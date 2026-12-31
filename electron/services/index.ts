import type { Database } from '../database.ts';
import type { Expense } from '../../src/types/expense.ts';
import type { Income } from '../../src/types/income.ts';
import type { AppSettings, ClearableData, NetWorthEntry } from '../../src/types/app.ts';
import { createBankService } from './banks.ts';
import { createInvestmentService } from './investments.ts';
import { createLoanService } from './loans.ts';
import { createMovementService } from './movements.ts';
import { createOtherAssetService } from './otherAssets.ts';
import { money } from './util.ts';

const createNetWorthService = (db: Database) => {
  const monthPrefix = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, '0')}-`;
  const save = (date: string, value: number) =>
    db.run(
      `INSERT INTO net_worth_history (date, total_value) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET total_value = excluded.total_value`,
      date, money(value),
    );
  return {
    list: (): NetWorthEntry[] => db.all<NetWorthEntry>('SELECT * FROM net_worth_history ORDER BY date'),
    save(date: string, value: number): void {
      save(date, value);
    },
    /** Imposta lo stesso valore per tutti i giorni del mese (0 = gennaio). */
    saveMonth: (year: number, month: number, value: number): void =>
      db.tx(() => {
        const days = new Date(year, month + 1, 0).getDate();
        for (let day = 1; day <= days; day++) {
          save(monthPrefix(year, month) + String(day).padStart(2, '0'), value);
        }
      }),
    removeMonth(year: number, month: number): void {
      db.run('DELETE FROM net_worth_history WHERE substr(date, 1, 8) = ?', monthPrefix(year, month));
    },
  };
};

const SETTING_KEYS: readonly (keyof AppSettings)[] = [
  'fullName', 'avatar', 'theme', 'priceSheetUrl', 'targetAllocations',
];

const createSettingsService = (db: Database) => ({
  getAll(): AppSettings {
    const rows = db.all<{ key: string; value: string }>('SELECT * FROM settings');
    return Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]));
  },
  /** I valori `null` rimuovono l'impostazione. */
  set: (values: { [K in keyof AppSettings]: AppSettings[K] | null }): void =>
    db.tx(() => {
      for (const key of SETTING_KEYS) {
        if (!(key in values)) continue;
        const value = values[key];
        if (value === null || value === undefined) db.run('DELETE FROM settings WHERE key = ?', key);
        else db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
      }
    }),
});

const createDataService = (db: Database) => {
  const clearers: Record<Exclude<ClearableData, 'all'>, () => unknown> = {
    incomes: () => db.run('DELETE FROM incomes'),
    expenses: () => db.run('DELETE FROM expenses'),
    // I movimenti restano nello storico, ma senza banca associata.
    banks: () => {
      for (const table of ['expenses', 'incomes', 'loan_payments']) db.run(`UPDATE ${table} SET bank_id = NULL`);
      db.run('DELETE FROM bank_transfers');
      db.run('DELETE FROM banks');
    },
    investments: () => {
      db.run('DELETE FROM incomes WHERE id IN (SELECT income_id FROM investment_dividends)');
      db.run('DELETE FROM investments');
    },
    loans: () => db.run('DELETE FROM loans'),
    other_assets: () => db.run('DELETE FROM other_assets'),
  };
  return {
    clear: (type: ClearableData): void =>
      db.tx(() => {
        if (type !== 'all') {
          if (!Object.hasOwn(clearers, type)) throw new Error('Tipo di dati sconosciuto');
          clearers[type]();
          return;
        }
        for (const clear of Object.values(clearers)) clear();
        for (const table of ['expense_categories', 'income_categories', 'other_asset_categories']) {
          db.run(`DELETE FROM ${table} WHERE is_default = 0`);
        }
        db.run('DELETE FROM net_worth_history');
        db.run('DELETE FROM settings');
      }),
  };
};

export const createServices = (db: Database) => ({
  banks: createBankService(db),
  incomes: createMovementService<Income>(db, 'income'),
  expenses: createMovementService<Expense>(db, 'expense'),
  loans: createLoanService(db),
  otherAssets: createOtherAssetService(db),
  investments: createInvestmentService(db),
  netWorth: createNetWorthService(db),
  settings: createSettingsService(db),
  data: createDataService(db),
});

export type Services = ReturnType<typeof createServices>;

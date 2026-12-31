import type { Database } from '../database.ts';
import type { Bank, BankTransfer, CreateBankData, CreateTransferData, UpdateBankData } from '../../src/types/bank.ts';
import { adjustBalance, assertAmount, money, newId, now } from './util.ts';

const listBanks = (db: Database) => db.all<Bank>('SELECT * FROM banks ORDER BY created_at, rowid');

export const createBankService = (db: Database) => ({
  list: (): Bank[] => listBanks(db),

  listTransfers(): BankTransfer[] {
    const banks = new Map(listBanks(db).map((b) => [b.id, b]));
    return db
      .all<BankTransfer>('SELECT * FROM bank_transfers ORDER BY date DESC, rowid DESC')
      .map((t) => ({ ...t, from_bank: banks.get(t.from_bank_id), to_bank: banks.get(t.to_bank_id) }));
  },

  create(data: CreateBankData): void {
    db.insert('banks', {
      id: newId(),
      name: data.name,
      iban: data.iban || null,
      balance: money(data.balance),
      icon: data.icon,
      min_balance_alert: data.min_balance_alert || null,
      created_at: now(),
      updated_at: now(),
    });
  },

  update(id: string, data: UpdateBankData): void {
    const values = { ...data, updated_at: now() };
    if (values.balance !== undefined) values.balance = money(values.balance);
    db.update('banks', id, values, ['name', 'iban', 'balance', 'icon', 'min_balance_alert', 'is_archived', 'updated_at']);
  },

  remove(id: string): void {
    const { used } = db.get<{ used: number }>(
      `SELECT EXISTS(SELECT 1 FROM expenses WHERE bank_id = ?1)
           OR EXISTS(SELECT 1 FROM incomes WHERE bank_id = ?1)
           OR EXISTS(SELECT 1 FROM loan_payments WHERE bank_id = ?1)
           OR EXISTS(SELECT 1 FROM bank_transfers WHERE from_bank_id = ?1 OR to_bank_id = ?1) AS used`,
      id,
    )!;
    if (used) throw new Error('Questa banca ha movimenti collegati: archiviala invece di eliminarla');
    db.run('DELETE FROM banks WHERE id = ?', id);
  },

  transfer: (data: CreateTransferData): void =>
    db.tx(() => {
      const amount = assertAmount(data.amount);
      if (data.from_bank_id === data.to_bank_id) throw new Error('Scegli due banche diverse');
      const from = db.get<Bank>('SELECT * FROM banks WHERE id = ?', data.from_bank_id);
      if (!from) throw new Error('Banca non trovata');
      if (from.balance < amount) throw new Error('Saldo insufficiente');

      adjustBalance(db, data.from_bank_id, -amount);
      adjustBalance(db, data.to_bank_id, amount);
      db.insert('bank_transfers', {
        id: newId(),
        from_bank_id: data.from_bank_id,
        to_bank_id: data.to_bank_id,
        amount,
        date: data.date,
        reason: data.reason || null,
        created_at: now(),
      });
    }),
});

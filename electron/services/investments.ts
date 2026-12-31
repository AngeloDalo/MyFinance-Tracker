import type { Database } from '../database.ts';
import type { Income } from '../../src/types/income.ts';
import type {
  CreateDividendData,
  CreateInvestmentData,
  CreateTransactionData,
  Investment,
  InvestmentDividend,
  InvestmentPriceUpdate,
  InvestmentTransaction,
  TransactionType,
  UpdateInvestmentData,
} from '../../src/types/investment.ts';
import { createCategoryStore } from './categories.ts';
import { createMovementService } from './movements.ts';
import { assertAmount, groupBy, money, newId, now, precise } from './util.ts';

export interface InvestmentWithHistory extends Investment {
  transactions: InvestmentTransaction[];
  price_updates: InvestmentPriceUpdate[];
  dividends: InvestmentDividend[];
}

export interface InvestmentImportRow extends CreateInvestmentData {
  sell_date?: string;
  sell_price?: number;
  sell_fees?: number;
}

export interface DividendImportRow {
  ticker: string;
  date: string;
  net_amount: number;
}

export interface UpdateTransactionData {
  transaction_date?: string;
  quantity?: number;
  price_per_unit?: number;
  fees?: number;
  notes?: string;
}

const EPSILON = 1e-7;
const DIVIDEND_CATEGORY = 'Dividendi';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Errore imprevisto');

export const createInvestmentService = (db: Database) => {
  const incomes = createMovementService<Income>(db, 'income');
  const incomeCategories = createCategoryStore(db, 'income_categories');

  const normalizeTicker = (ticker: string) => ticker.trim().toUpperCase();

  const remainingQuantity = (investmentId: string): { sold: number; remaining: number } =>
    db.get<{ sold: number; remaining: number }>(
      `SELECT COALESCE(SUM(CASE transaction_type WHEN 'sell' THEN quantity END), 0) AS sold,
              COALESCE(SUM(CASE transaction_type WHEN 'buy' THEN quantity ELSE -quantity END), 0) AS remaining
       FROM investment_transactions WHERE investment_id = ?`,
      investmentId,
    )!;

  const setStatus = (id: string, status: Investment['status']) =>
    db.run('UPDATE investments SET status = ?, updated_at = ? WHERE id = ?', status, now(), id);

  /** Ricalcola lo stato dalle transazioni, rifiutando vendite superiori agli acquisti. */
  const refreshStatus = (investmentId: string) => {
    const { sold, remaining } = remainingQuantity(investmentId);
    if (remaining < -EPSILON) throw new Error('Quantità da vendere superiore a quella posseduta');
    if (Math.abs(remaining) <= EPSILON) setStatus(investmentId, 'closed');
    else setStatus(investmentId, sold > 0 ? 'partial' : 'open');
  };

  const insertTransaction = (
    investmentId: string,
    type: TransactionType,
    data: { date: string; quantity: number; price: number; fees: number; notes?: string },
  ) => {
    if (!(data.quantity > 0)) throw new Error('Quantità non valida');
    if (!(data.price > 0)) throw new Error('Prezzo non valido');
    db.insert('investment_transactions', {
      id: newId(),
      investment_id: investmentId,
      transaction_type: type,
      transaction_date: data.date,
      quantity: precise(data.quantity),
      price_per_unit: precise(data.price),
      total_value: money(data.quantity * data.price),
      fees: money(data.fees),
      notes: data.notes || null,
      created_at: now(),
    });
  };

  const insertPrice = (investmentId: string, price: number, source: 'manual' | 'api') => {
    if (!(price > 0)) throw new Error('Prezzo non valido');
    db.insert('investment_price_updates', {
      id: newId(), investment_id: investmentId, price: precise(price), update_date: now(), source,
    });
  };

  const create = (data: CreateInvestmentData): Investment =>
    db.tx(() => {
      const id = newId();
      db.insert('investments', {
        id,
        asset_name: data.asset_name,
        isin_ticker: normalizeTicker(data.isin_ticker),
        category: data.category,
        broker: data.broker || null,
        notes: data.notes || null,
        created_at: now(),
        updated_at: now(),
      });
      insertTransaction(id, 'buy', {
        date: data.transaction_date, quantity: data.quantity, price: data.price_per_unit, fees: data.fees,
      });
      insertPrice(id, data.price_per_unit, 'manual');
      return db.get<Investment>('SELECT * FROM investments WHERE id = ?', id)!;
    });

  const getTransaction = (id: string): InvestmentTransaction => {
    const row = db.get<InvestmentTransaction>('SELECT * FROM investment_transactions WHERE id = ?', id);
    if (!row) throw new Error('Transazione non trovata');
    return row;
  };

  const investmentsByTicker = () =>
    new Map(db.all<Investment>('SELECT * FROM investments').map((i) => [normalizeTicker(i.isin_ticker), i]));

  const insertDividend = (
    data: Omit<CreateDividendData, 'bank_id'>, bankId: string | null, imported: boolean, withIncome: boolean, note: string,
  ) => {
    const net = assertAmount(data.gross_amount - data.tax_withheld, 'Importo netto');
    const incomeId = withIncome
      ? incomes.create(
          {
            date: data.payment_date,
            category_id: incomeCategories.findOrCreate(DIVIDEND_CATEGORY, '💰').id,
            amount: net,
            bank_id: bankId,
            note,
          },
          { is_imported: imported },
        )
      : null;
    db.insert('investment_dividends', {
      id: newId(),
      investment_id: data.investment_id,
      income_id: incomeId,
      payment_date: data.payment_date,
      gross_amount: money(data.gross_amount),
      tax_withheld: money(data.tax_withheld),
      net_amount: net,
      currency: data.currency || 'EUR',
      notes: data.notes || null,
      created_at: now(),
    });
  };

  return {
    list(): InvestmentWithHistory[] {
      const byInvestment = <T extends { investment_id: string }>(sql: string) =>
        groupBy(db.all<T>(sql), (r) => r.investment_id);
      const transactions = byInvestment<InvestmentTransaction>(
        'SELECT * FROM investment_transactions ORDER BY transaction_date, rowid');
      const prices = byInvestment<InvestmentPriceUpdate>(
        'SELECT * FROM investment_price_updates ORDER BY update_date DESC, rowid DESC');
      const dividends = byInvestment<InvestmentDividend>(
        'SELECT * FROM investment_dividends ORDER BY payment_date DESC, rowid DESC');
      return db.all<Investment>('SELECT * FROM investments ORDER BY created_at DESC, rowid DESC').map((i) => ({
        ...i,
        transactions: transactions.get(i.id) ?? [],
        price_updates: prices.get(i.id) ?? [],
        dividends: dividends.get(i.id) ?? [],
      }));
    },

    create,

    update(id: string, data: UpdateInvestmentData): void {
      const values: UpdateInvestmentData & { updated_at: string } = { ...data, updated_at: now() };
      if (values.isin_ticker !== undefined) values.isin_ticker = normalizeTicker(values.isin_ticker);
      db.update('investments', id, values,
        ['asset_name', 'isin_ticker', 'category', 'broker', 'notes', 'status', 'updated_at']);
    },

    remove(id: string): void {
      db.run('DELETE FROM investments WHERE id = ?', id);
    },

    addTransaction: (data: CreateTransactionData): void =>
      db.tx(() => {
        insertTransaction(data.investment_id, data.transaction_type, {
          date: data.transaction_date,
          quantity: data.quantity,
          price: data.price_per_unit,
          fees: data.fees,
          notes: data.notes,
        });
        // Un nuovo acquisto riapre la posizione anche dopo vendite precedenti.
        if (data.transaction_type === 'buy') setStatus(data.investment_id, 'open');
        else refreshStatus(data.investment_id);
      }),

    updateTransaction: (id: string, data: UpdateTransactionData): void =>
      db.tx(() => {
        const merged = { ...getTransaction(id), ...data };
        if (!(merged.quantity > 0)) throw new Error('Quantità non valida');
        if (!(merged.price_per_unit > 0)) throw new Error('Prezzo non valido');
        db.update('investment_transactions', id, {
          transaction_date: merged.transaction_date,
          quantity: precise(merged.quantity),
          price_per_unit: precise(merged.price_per_unit),
          total_value: money(merged.quantity * merged.price_per_unit),
          fees: money(merged.fees),
          notes: merged.notes || null,
        }, ['transaction_date', 'quantity', 'price_per_unit', 'total_value', 'fees', 'notes']);
        refreshStatus(merged.investment_id);
      }),

    removeTransaction: (id: string): void =>
      db.tx(() => {
        const { investment_id } = getTransaction(id);
        db.run('DELETE FROM investment_transactions WHERE id = ?', id);
        refreshStatus(investment_id);
      }),

    updatePrice: (investmentId: string, price: number): void => insertPrice(investmentId, price, 'manual'),

    /** Se è indicata una banca registra anche l'entrata e aggiorna il saldo. */
    addDividend: (data: CreateDividendData): void =>
      db.tx(() => {
        const investment = db.get<Investment>('SELECT * FROM investments WHERE id = ?', data.investment_id);
        if (!investment) throw new Error('Investimento non trovato');
        const note = `Dividendo ${investment.asset_name}${data.notes ? ` - ${data.notes}` : ''}`;
        insertDividend(data, data.bank_id || null, false, Boolean(data.bank_id), note);
      }),

    removeDividend: (id: string): void =>
      db.tx(() => {
        const dividend = db.get<InvestmentDividend>('SELECT * FROM investment_dividends WHERE id = ?', id);
        if (!dividend) throw new Error('Dividendo non trovato');
        if (dividend.income_id) incomes.remove(dividend.income_id);
        db.run('DELETE FROM investment_dividends WHERE id = ?', id);
      }),

    /** Ogni riga è indipendente: quelle errate vengono scartate e riportate, le altre importate. */
    importRows: (rows: InvestmentImportRow[]): { imported: number; updated: number; errors: string[] } =>
      db.tx(() => {
        const known = investmentsByTicker();
        const errors: string[] = [];
        let imported = 0;
        let updated = 0;
        rows.forEach((row, index) => {
          const ticker = normalizeTicker(row.isin_ticker);
          try {
            const existing = known.get(ticker);
            const saved = db.tx(() => {
              const investment = existing ?? create(row);
              if (existing) {
                insertTransaction(existing.id, 'buy', {
                  date: row.transaction_date, quantity: row.quantity, price: row.price_per_unit,
                  fees: row.fees, notes: row.notes,
                });
              }
              if (row.sell_date && row.sell_price) {
                insertTransaction(investment.id, 'sell', {
                  date: row.sell_date, quantity: row.quantity, price: row.sell_price, fees: row.sell_fees ?? 0,
                  notes: row.notes ? `Vendita - ${row.notes}` : 'Vendita da import CSV',
                });
              }
              refreshStatus(investment.id);
              return investment;
            });
            known.set(ticker, saved);
            if (existing) updated++;
            else imported++;
          } catch (error) {
            errors.push(`Riga ${index + 1} (${ticker}): ${messageOf(error)}`);
          }
        });
        return { imported, updated, errors };
      }),

    importDividends: (rows: DividendImportRow[]): { imported: number; errors: string[] } =>
      db.tx(() => {
        const known = investmentsByTicker();
        const errors: string[] = [];
        let imported = 0;
        for (const row of rows) {
          const ticker = normalizeTicker(row.ticker);
          const investment = known.get(ticker);
          if (!investment) {
            errors.push(`${ticker}: Investimento non trovato`);
            continue;
          }
          try {
            db.tx(() =>
              insertDividend(
                {
                  investment_id: investment.id,
                  payment_date: row.date,
                  gross_amount: row.net_amount,
                  tax_withheld: 0,
                  notes: 'Importato da CSV',
                },
                null, true, true, `Dividendo ${investment.asset_name} (importato da CSV)`,
              ),
            );
            imported++;
          } catch (error) {
            errors.push(`${ticker} (${row.date}): ${messageOf(error)}`);
          }
        }
        return { imported, errors };
      }),
  };
};

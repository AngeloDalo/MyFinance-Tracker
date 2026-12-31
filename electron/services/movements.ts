import type { Database } from '../database.ts';
import type { Bank } from '../../src/types/bank.ts';
import { createCategoryStore, type Category } from './categories.ts';
import { adjustBalance, assertAmount, newId, now } from './util.ts';

/** Categoria usata dalle rate dei prestiti: non si può rinominare né eliminare. */
export const LOAN_CATEGORY = 'Prestito/Mutuo';

export interface MovementInput {
  date: string;
  category_id: string;
  amount: number;
  bank_id: string | null;
  note?: string | null;
}

interface MovementRow {
  id: string;
  date: string;
  category_id: string;
  amount: number;
  bank_id: string | null;
  note: string | null;
  is_imported: boolean;
  created_at: string;
  updated_at: string;
}

export interface MovementImportRow {
  date: string;
  amount: number;
  categoryName: string;
}

/**
 * Entrate e uscite sono speculari: cambia solo il segno con cui toccano il saldo.
 * I movimenti importati da CSV non modificano mai i saldi.
 */
export const createMovementService = <T extends MovementRow>(db: Database, kind: 'income' | 'expense') => {
  const table = kind === 'income' ? 'incomes' : 'expenses';
  const sign = kind === 'income' ? 1 : -1;
  const categories = createCategoryStore(db, kind === 'income' ? 'income_categories' : 'expense_categories');

  const get = (id: string): T => {
    const row = db.get<T>(`SELECT * FROM ${table} WHERE id = ?`, id);
    if (!row) throw new Error('Movimento non trovato');
    return row;
  };

  const affectBank = (row: Pick<MovementRow, 'bank_id' | 'amount' | 'is_imported'>, direction: 1 | -1) => {
    if (row.bank_id && !row.is_imported) adjustBalance(db, row.bank_id, direction * sign * row.amount);
  };

  const assertNotProtected = (category: Category, action: string) => {
    if (kind === 'expense' && category.name === LOAN_CATEGORY) {
      throw new Error(`La categoria "${LOAN_CATEGORY}" non può essere ${action}`);
    }
  };

  const create = (
    input: MovementInput,
    extra: { is_imported?: boolean; loan_payment_id?: string } = {},
  ): string =>
    db.tx(() => {
      const row = {
        id: newId(),
        date: input.date,
        category_id: input.category_id,
        amount: assertAmount(input.amount),
        bank_id: input.bank_id || null,
        note: input.note || null,
        is_imported: false,
        ...extra,
        created_at: now(),
        updated_at: now(),
      };
      db.insert(table, row);
      affectBank(row, 1);
      return row.id;
    });

  const remove = (id: string): void =>
    db.tx(() => {
      affectBank(get(id), -1);
      db.run(`DELETE FROM ${table} WHERE id = ?`, id);
    });

  return {
    list(): (T & { category?: Category; bank?: Bank })[] {
      const categoryById = new Map(categories.list().map((c) => [c.id, c]));
      const bankById = new Map(db.all<Bank>('SELECT * FROM banks').map((b) => [b.id, b]));
      return db.all<T>(`SELECT * FROM ${table} ORDER BY date DESC, rowid DESC`).map((row) => ({
        ...row,
        category: categoryById.get(row.category_id),
        bank: row.bank_id ? bankById.get(row.bank_id) : undefined,
      }));
    },

    create,
    remove,

    update: (id: string, data: Partial<MovementInput>): void =>
      db.tx(() => {
        const before = get(id);
        const values = { ...data, updated_at: now() };
        if (values.amount !== undefined) values.amount = assertAmount(values.amount);
        if (values.bank_id !== undefined) values.bank_id = values.bank_id || null;
        affectBank(before, -1);
        db.update(table, id, values, ['date', 'category_id', 'amount', 'bank_id', 'note', 'updated_at']);
        affectBank(get(id), 1);
      }),

    /** Importa le righe già validate, creando le categorie mancanti. */
    importRows: (rows: MovementImportRow[], bankId?: string): { imported: number; categoriesCreated: string[] } =>
      db.tx(() => {
        const known = new Map(categories.list().map((c) => [c.name.toLowerCase(), c.id]));
        const categoriesCreated: string[] = [];
        for (const row of rows) {
          const name = row.categoryName.trim();
          let categoryId = known.get(name.toLowerCase());
          if (!categoryId) {
            categoryId = categories.findOrCreate(name).id;
            known.set(name.toLowerCase(), categoryId);
            categoriesCreated.push(name);
          }
          create(
            { date: row.date, amount: row.amount, category_id: categoryId, bank_id: bankId ?? null, note: 'Importato da CSV' },
            { is_imported: true },
          );
        }
        return { imported: rows.length, categoriesCreated };
      }),

    listCategories: categories.list,
    createCategory: (data: { name: string; icon: string }): Category => categories.create(data.name, data.icon),

    updateCategory(id: string, updates: { name?: string; icon?: string }): void {
      const category = categories.get(id);
      if (updates.name && updates.name.trim() !== category.name) assertNotProtected(category, 'rinominata');
      categories.update(id, updates);
    },

    deleteCategory(id: string): void {
      assertNotProtected(categories.get(id), 'eliminata');
      const { count } = db.get<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table} WHERE category_id = ?`, id)!;
      if (count > 0) {
        throw new Error(`Impossibile eliminare: ${count} ${count === 1 ? 'transazione usa' : 'transazioni usano'} questa categoria`);
      }
      categories.remove(id);
    },

    /** Sposta tutti i movimenti da una categoria all'altra ed elimina la prima. */
    mergeCategories: (sourceId: string, targetId: string): void =>
      db.tx(() => {
        if (sourceId === targetId) throw new Error('Scegli due categorie diverse');
        assertNotProtected(categories.get(sourceId), 'eliminata');
        categories.get(targetId);
        db.run(`UPDATE ${table} SET category_id = ?, updated_at = ? WHERE category_id = ?`, targetId, now(), sourceId);
        categories.remove(sourceId);
      }),
  };
};

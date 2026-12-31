import { useCallback, useMemo, useState } from 'react';
import { api, attempt, errorMessage } from '../lib/api';
import { parseDate, parseMovementsCsv, type MovementCsvRow } from '../lib/movementsCsv';
import { useLoader } from './useLoader';
import type { Expense, ExpenseCategory } from '../types/expense';
import type { Income } from '../types/income';

// Le categorie di entrate e uscite hanno la stessa forma.
type Category = ExpenseCategory;
type MovementInput = { date: string; category_id: string; amount: number; bank_id: string; note?: string };

export interface ImportOutcome {
  success: boolean;
  imported: number;
  errors: string[];
  categoriesCreated: string[];
}

const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth();

/** Logica comune a entrate e uscite: cambiano solo la tabella e il segno sul saldo. */
export const useMovements = <T extends Income | Expense>(kind: 'income' | 'expense') => {
  const service = kind === 'income' ? api.incomes : api.expenses;
  const [items, setItems] = useState<T[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const refresh = useCallback(async () => {
    const source = kind === 'income' ? api.incomes : api.expenses;
    const [categoryRows, rows] = await Promise.all([source.listCategories(), source.list()]);
    setCategories(categoryRows);
    setItems(rows as T[]);
  }, [kind]);

  const { loading, error, reload } = useLoader(refresh);

  const create = (data: MovementInput) => attempt(() => service.create(data), refresh);
  const update = (id: string, data: Partial<MovementInput>) => attempt(() => service.update(id, data), refresh);
  const remove = (item: T) => attempt(() => service.remove(item.id), refresh);

  const checkCategoryExists = (name: string, excludeId?: string): Category | undefined => {
    const wanted = name.trim().toLowerCase();
    return categories.find(c => c.name.toLowerCase() === wanted && c.id !== excludeId);
  };

  const createCategory = async (
    data: { name: string; icon: string }
  ): Promise<{ success: boolean; error?: string; category?: Category; existingCategory?: Category }> => {
    const existingCategory = checkCategoryExists(data.name);
    if (existingCategory) {
      return { success: false, error: `Esiste già una categoria "${existingCategory.name}"`, existingCategory };
    }
    try {
      const category = await service.createCategory(data);
      await refresh();
      return { success: true, category };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  };

  const updateCategory = async (
    categoryId: string,
    updates: { icon?: string; name?: string }
  ): Promise<{ success: boolean; error?: string; mergeRequired?: boolean; targetCategory?: Category }> => {
    const targetCategory = updates.name ? checkCategoryExists(updates.name, categoryId) : undefined;
    if (targetCategory) {
      return {
        success: false,
        error: `Esiste già una categoria "${targetCategory.name}". Vuoi unire le due categorie?`,
        mergeRequired: true,
        targetCategory,
      };
    }
    return attempt(() => service.updateCategory(categoryId, updates), refresh);
  };

  const deleteCategory = (id: string) => attempt(() => service.deleteCategory(id), refresh);
  const mergeCategories = (sourceId: string, targetId: string) =>
    attempt(() => service.mergeCategories(sourceId, targetId), refresh);

  // Le righe non valide vengono segnalate; tutte le altre sono importate in un'unica operazione.
  const importFromCsv = async (rows: MovementCsvRow[], bankId?: string): Promise<ImportOutcome> => {
    const errors: string[] = [];
    const valid: MovementCsvRow[] = [];
    rows.forEach((row, index) => {
      const date = parseDate(row.date);
      if (!date) errors.push(`Riga ${index + 1}: Data non valida "${row.date}"`);
      else if (!(row.amount > 0)) errors.push(`Riga ${index + 1}: Importo non valido "${row.amount}"`);
      else valid.push({ ...row, date });
    });
    try {
      const { imported, categoriesCreated } = await service.importRows(valid, bankId);
      await refresh();
      return { success: imported > 0 && errors.length === 0, imported, errors, categoriesCreated };
    } catch (err) {
      return { success: false, imported: 0, errors: [...errors, errorMessage(err)], categoriesCreated: [] };
    }
  };

  const parseCsv = (content: string) => parseMovementsCsv(content, kind);

  const thisMonth = monthKey(new Date());
  const inMonth = (key: number) => items.filter(item => monthKey(new Date(item.date)) === key);
  const sum = (list: T[]) => list.reduce((total, item) => total + item.amount, 0);

  const currentMonthTotal = useMemo(() => sum(inMonth(thisMonth)), [items, thisMonth]);
  const previousMonthTotal = useMemo(() => sum(inMonth(thisMonth - 1)), [items, thisMonth]);

  // Variazione percentuale rispetto al mese precedente
  const monthlyChange = previousMonthTotal === 0
    ? (currentMonthTotal > 0 ? 100 : 0)
    : ((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 100;

  const byCategory = useMemo(() => {
    const grouped: Record<string, { category: Category; total: number; count: number }> = {};
    for (const item of inMonth(thisMonth)) {
      if (!item.category) continue;
      const entry = (grouped[item.category.id] ??= { category: item.category, total: 0, count: 0 });
      entry.total += item.amount;
      entry.count += 1;
    }
    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [items, thisMonth]);

  // Totali degli ultimi 6 mesi per il grafico
  const byMonth = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const key = thisMonth - 5 + i;
    const month = new Date(Math.floor(key / 12), key % 12, 1)
      .toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
    return { month, total: sum(inMonth(key)) };
  }), [items, thisMonth]);

  return {
    items,
    categories,
    loading,
    error,
    reload,
    create,
    update,
    remove,
    createCategory,
    updateCategory,
    deleteCategory,
    mergeCategories,
    checkCategoryExists,
    importFromCsv,
    parseCsv,
    currentMonthTotal,
    previousMonthTotal,
    monthlyChange,
    byCategory,
    byMonth,
  };
};

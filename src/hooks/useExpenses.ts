import { useMovements } from './useMovements';
import type { Expense } from '../types/expense';

// Categoria usata dalle rate dei prestiti: non si può rinominare né eliminare
export const PROTECTED_CATEGORY_NAME = 'Prestito/Mutuo';

export const useExpenses = () => {
  const { items, create, update, remove, byCategory, byMonth, ...rest } = useMovements<Expense>('expense');
  return {
    ...rest,
    expenses: items,
    createExpense: create,
    updateExpense: update,
    deleteExpense: remove,
    expensesByCategory: byCategory,
    expensesByMonth: byMonth,
  };
};

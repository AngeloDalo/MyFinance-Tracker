import { useMovements } from './useMovements';
import type { Income } from '../types/income';

export const useIncomes = () => {
  const { items, create, update, remove, byCategory, byMonth, ...rest } = useMovements<Income>('income');
  return {
    ...rest,
    incomes: items,
    createIncome: create,
    updateIncome: update,
    deleteIncome: remove,
    incomesByCategory: byCategory,
    incomesByMonth: byMonth,
  };
};

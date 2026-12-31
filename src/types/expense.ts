import type { Bank } from './bank.ts';

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

export interface Expense {
  id: string;
  date: string;
  category_id: string;
  amount: number;
  bank_id: string | null;
  note: string | null;
  is_imported: boolean;
  loan_payment_id: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  category?: ExpenseCategory;
  bank?: Bank;
}

export interface CsvExpenseImportRow {
  date: string;
  amount: number;
  categoryName: string;
}

export interface ExpenseImportResult {
  success: boolean;
  imported: number;
  errors: string[];
  categoriesCreated: string[];
}

export interface CreateExpenseData {
  date: string;
  category_id: string;
  amount: number;
  bank_id: string;
  note?: string;
}

export interface UpdateExpenseData {
  date?: string;
  category_id?: string;
  amount?: number;
  bank_id?: string;
  note?: string;
}

export interface CreateExpenseCategoryData {
  name: string;
  icon: string;
}

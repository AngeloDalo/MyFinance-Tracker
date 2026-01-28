import type { Bank } from './bank';

export interface ExpenseCategory {
  id: string;
  user_id: string | null;
  name: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  date: string;
  category_id: string;
  amount: number;
  bank_id: string | null;
  note: string | null;
  is_imported: boolean;
  is_recurring: boolean;
  attachment_url: string | null;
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

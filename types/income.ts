import type { Bank } from './bank';

export interface IncomeCategory {
  id: string;
  user_id: string | null;
  name: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

export interface Income {
  id: string;
  user_id: string;
  date: string;
  category_id: string;
  amount: number;
  bank_id: string | null;
  note: string | null;
  is_imported: boolean;
  created_at: string;
  updated_at: string;
  // Joined fields
  category?: IncomeCategory;
  bank?: Bank;
}

export interface CsvImportRow {
  date: string;
  amount: number;
  categoryName: string;
}

export interface ImportResult {
  success: boolean;
  imported: number;
  errors: string[];
  categoriesCreated: string[];
}

export interface CreateIncomeData {
  date: string;
  category_id: string;
  amount: number;
  bank_id: string;
  note?: string;
}

export interface UpdateIncomeData {
  date?: string;
  category_id?: string;
  amount?: number;
  bank_id?: string;
  note?: string;
}

export interface CreateCategoryData {
  name: string;
  icon: string;
}

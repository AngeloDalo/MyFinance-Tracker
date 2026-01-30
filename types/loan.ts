import type { Bank } from './bank';

export interface Loan {
  id: string;
  user_id: string;
  institution: string;
  purpose: string;
  amount_requested: number;
  total_installments: number;
  tan: number;
  taeg: number;
  first_installment_date: string;
  last_installment_date: string;
  first_installment_amount: number;
  last_installment_amount: number;
  recurring_installment_amount: number;
  first_interest_amount: number;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  payments?: LoanPayment[];
}

export interface LoanPayment {
  id: string;
  loan_id: string;
  installment_number: number;
  due_date: string;
  amount: number;
  interest_amount: number;
  capital_amount: number;
  is_paid: boolean;
  paid_date: string | null;
  bank_id: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  bank?: Bank;
  loan?: Loan;
}

export interface CreateLoanData {
  institution: string;
  purpose: string;
  amount_requested: number;
  total_installments: number;
  tan: number;
  taeg: number;
  first_installment_date: string;
  last_installment_date: string;
  first_installment_amount: number;
  last_installment_amount: number;
  recurring_installment_amount: number;
  first_interest_amount: number;
}

export interface UpdateLoanData {
  institution?: string;
  purpose?: string;
  amount_requested?: number;
  total_installments?: number;
  tan?: number;
  taeg?: number;
  first_installment_date?: string;
  last_installment_date?: string;
  first_installment_amount?: number;
  last_installment_amount?: number;
  recurring_installment_amount?: number;
  first_interest_amount?: number;
  is_completed?: boolean;
}

export interface MarkPaymentPaidData {
  payment_id: string;
  paid_date: string;
  bank_id: string | null;
}

export const LOAN_PURPOSES = [
  { name: 'Auto', icon: '🚗' },
  { name: 'Casa', icon: '🏠' },
  { name: 'Studi', icon: '🎓' },
  { name: 'Personale', icon: '💰' },
  { name: 'Medico', icon: '🏥' },
  { name: 'Ristrutturazione', icon: '🔧' },
  { name: 'Elettrodomestici', icon: '🔌' },
  { name: 'Viaggio', icon: '✈️' },
  { name: 'Altro', icon: '📋' },
] as const;

export const getLoanPurposeIcon = (purpose: string): string => {
  const found = LOAN_PURPOSES.find(p => p.name.toLowerCase() === purpose.toLowerCase());
  return found?.icon || '📋';
};

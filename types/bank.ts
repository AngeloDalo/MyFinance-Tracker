export interface Bank {
  id: string;
  user_id: string;
  name: string;
  iban: string | null;
  balance: number;
  icon: string;
  min_balance_alert: number | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface BankTransfer {
  id: string;
  user_id: string;
  from_bank_id: string;
  to_bank_id: string;
  amount: number;
  date: string;
  reason: string | null;
  created_at: string;
  // Joined fields
  from_bank?: Bank;
  to_bank?: Bank;
}

export interface CreateBankData {
  name: string;
  iban?: string;
  balance: number;
  icon: string;
  min_balance_alert?: number;
}

export interface UpdateBankData {
  name?: string;
  iban?: string;
  balance?: number;
  icon?: string;
  min_balance_alert?: number;
  is_archived?: boolean;
}

export interface CreateTransferData {
  from_bank_id: string;
  to_bank_id: string;
  amount: number;
  date: string;
  reason?: string;
}

// Common bank icons/emojis
export const BANK_ICONS = [
  '🏦', '💳', '💰', '🏧', '💵', '💶', '🪙', '📊',
  '🔵', '🟢', '🟡', '🔴', '🟣', '⚫', '🟠', '⬛',
];

// Investment Types for MyFinance Tracker

export type InvestmentCategory =
  | 'azioni'
  | 'etf'
  | 'etn'
  | 'obbligazioni'
  | 'crypto'
  | 'fondo_pensione'
  | 'materie_prime'
  | 'fondi_comuni'
  | 'reit';

export type InvestmentStatus = 'open' | 'closed' | 'partial';

export type TransactionType = 'buy' | 'sell';

export interface Investment {
  id: string;
  user_id: string;
  asset_name: string;
  isin_ticker: string;
  category: InvestmentCategory;
  broker: string | null;
  status: InvestmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Calculated fields (from transactions)
  total_quantity?: number;
  average_price?: number;
  total_invested?: number;
  current_price?: number;
  current_value?: number;
  total_fees?: number;
  unrealized_pnl?: number;
  unrealized_pnl_percent?: number;
  realized_pnl?: number;
  first_transaction_date?: string;
  last_transaction_date?: string;
  // Dividend fields
  total_dividends_gross?: number;
  total_dividends_net?: number;
  total_dividends_tax?: number;
  dividend_yield?: number;
}

export interface InvestmentTransaction {
  id: string;
  investment_id: string;
  transaction_type: TransactionType;
  transaction_date: string;
  quantity: number;
  price_per_unit: number;
  total_value: number;
  fees: number;
  notes: string | null;
  created_at: string;
}

export interface InvestmentPriceUpdate {
  id: string;
  investment_id: string;
  price: number;
  update_date: string;
  source: 'manual' | 'api';
}

export interface InvestmentDividend {
  id: string;
  investment_id: string;
  income_id: string | null;
  payment_date: string;
  ex_dividend_date?: string;
  gross_amount: number;
  tax_withheld: number;
  net_amount: number;
  currency: string;
  notes: string | null;
  created_at: string;
}

export interface CreateDividendData {
  investment_id: string;
  payment_date: string;
  gross_amount: number;
  tax_withheld: number;
  bank_id?: string;
  currency?: string;
  notes?: string;
}

export interface CreateInvestmentData {
  asset_name: string;
  isin_ticker: string;
  category: InvestmentCategory;
  broker?: string;
  notes?: string;
  // Initial transaction data
  transaction_date: string;
  quantity: number;
  price_per_unit: number;
  fees: number;
}

export interface UpdateInvestmentData {
  asset_name?: string;
  isin_ticker?: string;
  category?: InvestmentCategory;
  broker?: string;
  notes?: string;
  status?: InvestmentStatus;
}

export interface CreateTransactionData {
  investment_id: string;
  transaction_type: TransactionType;
  transaction_date: string;
  quantity: number;
  price_per_unit: number;
  fees: number;
  notes?: string;
}

export interface ClosePositionData {
  transaction_date: string;
  price_per_unit: number;
  fees: number;
  quantity?: number; // Optional: if not provided, close entire position
}

export interface UpdatePriceData {
  price: number;
}

// CSV Import types
export interface CsvInvestmentImportRow {
  ISIN_TICKER: string;
  NOME_ASSET?: string;
  CATEGORIA: string;
  DATA_APERTURA: string;
  QUANTITA: string;
  PREZZO_APERTURA: string;
  PREZZO_CARICO: string;
  COMMISSIONI_ACQUISTO: string;
  DATA_CHIUSURA?: string;
  PREZZO_CHIUSURA?: string;
  COMMISSIONI_VENDITA?: string;
  BROKER?: string;
  NOTE?: string;
}

// Category configuration
export const INVESTMENT_CATEGORIES: { value: InvestmentCategory; label: string; icon: string }[] = [
  { value: 'azioni', label: 'Azioni', icon: '📈' },
  { value: 'etf', label: 'ETF', icon: '📊' },
  { value: 'etn', label: 'ETN', icon: '📉' },
  { value: 'obbligazioni', label: 'Obbligazioni', icon: '📜' },
  { value: 'crypto', label: 'Criptovalute', icon: '₿' },
  { value: 'fondo_pensione', label: 'Fondo Pensione', icon: '🏦' },
  { value: 'materie_prime', label: 'Materie Prime', icon: '🥇' },
  { value: 'fondi_comuni', label: 'Fondi Comuni', icon: '💼' },
  { value: 'reit', label: 'REIT', icon: '🏢' },
];

export const getCategoryLabel = (category: InvestmentCategory): string => {
  const found = INVESTMENT_CATEGORIES.find(c => c.value === category);
  return found?.label || category;
};

export const getCategoryIcon = (category: InvestmentCategory): string => {
  const found = INVESTMENT_CATEGORIES.find(c => c.value === category);
  return found?.icon || '📊';
};

export const getStatusLabel = (status: InvestmentStatus): string => {
  switch (status) {
    case 'open':
      return 'Aperta';
    case 'closed':
      return 'Chiusa';
    case 'partial':
      return 'Parziale';
    default:
      return status;
  }
};

export const getStatusColor = (status: InvestmentStatus): string => {
  switch (status) {
    case 'open':
      return 'text-emerald-400 bg-emerald-500/10';
    case 'closed':
      return 'text-gray-400 bg-gray-500/10';
    case 'partial':
      return 'text-amber-400 bg-amber-500/10';
    default:
      return 'text-gray-400 bg-gray-500/10';
  }
};

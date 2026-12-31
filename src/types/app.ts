export interface NetWorthEntry {
  date: string;
  total_value: number;
}

export interface AppSettings {
  fullName?: string;
  /** Immagine del profilo come data URL. */
  avatar?: string;
  theme?: 'dark' | 'light';
  priceSheetUrl?: string;
  /** Percentuale obiettivo per id investimento. */
  targetAllocations?: Record<string, number>;
}

export type ClearableData =
  | 'incomes' | 'expenses' | 'banks' | 'investments' | 'loans' | 'other_assets' | 'all';

export interface AppInfo {
  version: string;
  dataDir: string;
}

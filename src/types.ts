
export enum AssetType {
  INVESTMENT = 'Investimento',
  BANK = 'Liquidità',
  LOAN = 'Prestito',
  OTHER = 'Altra Attività'
}

export interface FinancialAsset {
  id: string;
  name: string;
  type: AssetType;
  value: number;
  icon?: string;
  changePercent?: number;
  changeValue?: number;
  remainingAmount?: number; // Specifically for loans
  category?: 'Azioni' | 'Obbligazioni' | 'Liquidità' | 'Fondo Pensione' | 'Altro';
  isHidden?: boolean;
}

export interface MonthlyData {
  month: string;
  year: number;
  netWorth: number;
}

export interface PortfolioDistribution {
  category: string;
  value: number;
  color: string;
}

export type Page = 'home' | 'entrate' | 'uscite' | 'banche' | 'investimenti' | 'prestiti' | 'altre_attivita' | 'profilo';

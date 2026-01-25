
import { FinancialAsset, AssetType, MonthlyData } from './types';

export const INITIAL_ASSETS: FinancialAsset[] = [
  { id: '1', name: 'Conto Corrente Intesa', type: AssetType.BANK, value: 12450.50, isHidden: false },
  { id: '2', name: 'Portfolio ETF S&P 500', type: AssetType.INVESTMENT, value: 34200.00, changePercent: 5.4, changeValue: 1750, category: 'Azioni', isHidden: false },
  { id: '3', name: 'Fondo Pensione Integrativo', type: AssetType.INVESTMENT, value: 8500.00, changePercent: 2.1, changeValue: 174, category: 'Fondo Pensione', isHidden: false },
  { id: '4', name: 'Mutuo Casa', type: AssetType.LOAN, value: -125000, remainingAmount: 125000, isHidden: false },
  { id: '5', name: 'Rolex Submariner', type: AssetType.OTHER, value: 12000.00, isHidden: false },
  { id: '6', name: 'Oro Fisico 100g', type: AssetType.OTHER, value: 7800.00, isHidden: false },
];

export const MOCK_CHART_DATA: MonthlyData[] = [
  { month: 'Gen', year: 2024, netWorth: 45000 },
  { month: 'Feb', year: 2024, netWorth: 46200 },
  { month: 'Mar', year: 2024, netWorth: 48500 },
  { month: 'Apr', year: 2024, netWorth: 47900 },
  { month: 'Mag', year: 2024, netWorth: 49000 },
  { month: 'Giu', year: 2024, netWorth: 51200 },
  { month: 'Lug', year: 2024, netWorth: 52000 },
  { month: 'Ago', year: 2024, netWorth: 53500 },
  { month: 'Set', year: 2024, netWorth: 54100 },
  { month: 'Ott', year: 2024, netWorth: 56000 },
  { month: 'Nov', year: 2024, netWorth: 57800 },
  { month: 'Dic', year: 2024, netWorth: 60200 },
  { month: 'Gen', year: 2025, netWorth: 61500 },
  { month: 'Feb', year: 2025, netWorth: 63000 },
];

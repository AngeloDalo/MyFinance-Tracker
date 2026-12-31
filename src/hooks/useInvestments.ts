import { useCallback, useMemo, useState } from 'react';
import { api, attempt, errorMessage } from '../lib/api';
import { getLastSyncTime, isSheetConfigured } from '../lib/priceService';
import { useLoader } from './useLoader';
import type {
  DividendImportRow,
  InvestmentImportRow,
  InvestmentWithHistory,
  UpdateTransactionData,
} from '../../electron/services/investments.ts';
import type {
  Investment,
  InvestmentTransaction,
  InvestmentPriceUpdate,
  InvestmentDividend,
  InvestmentCategory,
  CreateInvestmentData,
  UpdateInvestmentData,
  CreateTransactionData,
  ClosePositionData,
  UpdatePriceData,
  CreateDividendData,
} from '../types/investment';

// Helper to normalize floating point values (fixes precision errors like -8e-16)
const normalizeNumber = (value: number, decimals: number = 8): number => {
  // If value is effectively zero, return 0
  if (Math.abs(value) < 0.0000001) return 0;
  // Round to specified decimal places
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
};

// Calculate investment metrics from transactions
const calculateInvestmentMetrics = (
  investment: Investment,
  transactions: InvestmentTransaction[],
  priceUpdates: InvestmentPriceUpdate[],
  dividends: InvestmentDividend[]
): InvestmentWithHistory => {
  const buyTransactions = transactions.filter(t => t.transaction_type === 'buy');
  const sellTransactions = transactions.filter(t => t.transaction_type === 'sell');

  // Total bought quantity and value
  const totalBoughtQty = buyTransactions.reduce((sum, t) => sum + t.quantity, 0);
  const totalBoughtValue = buyTransactions.reduce((sum, t) => sum + t.total_value, 0);
  const totalBuyFees = buyTransactions.reduce((sum, t) => sum + t.fees, 0);

  // Total sold quantity and value
  const totalSoldQty = sellTransactions.reduce((sum, t) => sum + t.quantity, 0);
  const totalSoldValue = sellTransactions.reduce((sum, t) => sum + t.total_value, 0);
  const totalSellFees = sellTransactions.reduce((sum, t) => sum + t.fees, 0);

  // Current quantity held (normalized to fix floating point errors)
  const totalQuantity = normalizeNumber(totalBoughtQty - totalSoldQty);

  // Average price (weighted average of buys)
  const averagePrice = totalBoughtQty > 0 ? normalizeNumber(totalBoughtValue / totalBoughtQty) : 0;

  // Total invested (for current holdings)
  const totalInvested = totalQuantity > 0
    ? normalizeNumber(averagePrice * totalQuantity + (totalBuyFees * (totalQuantity / totalBoughtQty || 0)))
    : 0;

  // Get current price (latest price update or last transaction price)
  const latestPriceUpdate = [...priceUpdates].sort(
    (a, b) => new Date(b.update_date).getTime() - new Date(a.update_date).getTime()
  )[0];

  const lastBuyTransaction = [...buyTransactions].sort(
    (a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
  )[0];

  const currentPrice = latestPriceUpdate?.price || lastBuyTransaction?.price_per_unit || 0;

  // Current value (0 if no quantity held)
  const currentValue = totalQuantity > 0 ? normalizeNumber(currentPrice * totalQuantity) : 0;

  // Unrealized P&L (for open positions - 0 if position is closed)
  const unrealizedPnl = totalQuantity > 0 ? normalizeNumber(currentValue - (averagePrice * totalQuantity)) : 0;
  const unrealizedPnlPercent = totalQuantity > 0 && averagePrice > 0
    ? normalizeNumber((unrealizedPnl / (averagePrice * totalQuantity)) * 100)
    : 0;

  // Realized P&L (from sells)
  const realizedPnl = normalizeNumber(totalSoldValue - (averagePrice * totalSoldQty) - totalSellFees);

  // Total fees
  const totalFees = normalizeNumber(totalBuyFees + totalSellFees);

  // Transaction dates
  const allTransactionDates = transactions.map(t => t.transaction_date).sort();
  const firstTransactionDate = allTransactionDates[0];
  const lastTransactionDate = allTransactionDates[allTransactionDates.length - 1];

  // Dividend calculations
  const totalDividendsGross = normalizeNumber(dividends.reduce((sum, d) => sum + d.gross_amount, 0));
  const totalDividendsNet = normalizeNumber(dividends.reduce((sum, d) => sum + d.net_amount, 0));
  const totalDividendsTax = normalizeNumber(dividends.reduce((sum, d) => sum + d.tax_withheld, 0));
  // Dividend yield = (Total dividends net / Total invested) * 100
  const dividendYield = totalInvested > 0 ? normalizeNumber((totalDividendsNet / totalInvested) * 100) : 0;

  return {
    ...investment,
    transactions,
    price_updates: priceUpdates,
    dividends,
    total_quantity: totalQuantity,
    average_price: averagePrice,
    total_invested: totalInvested,
    current_price: currentPrice,
    current_value: currentValue,
    total_fees: totalFees,
    unrealized_pnl: unrealizedPnl,
    unrealized_pnl_percent: unrealizedPnlPercent,
    realized_pnl: realizedPnl,
    first_transaction_date: firstTransactionDate,
    last_transaction_date: lastTransactionDate,
    total_dividends_gross: totalDividendsGross,
    total_dividends_net: totalDividendsNet,
    total_dividends_tax: totalDividendsTax,
    dividend_yield: dividendYield,
  };
};

export const useInvestments = () => {
  const [investments, setInvestments] = useState<InvestmentWithHistory[]>([]);

  const refresh = useCallback(async () => {
    const rows = await api.investments.list();
    setInvestments(rows.map(i => calculateInvestmentMetrics(i, i.transactions, i.price_updates, i.dividends)));
  }, []);

  const { loading, error, reload } = useLoader(refresh);

  const createInvestment = (data: CreateInvestmentData) => attempt(() => api.investments.create(data), refresh);
  const updateInvestment = (id: string, data: UpdateInvestmentData) => attempt(() => api.investments.update(id, data), refresh);
  const deleteInvestment = (id: string) => attempt(() => api.investments.remove(id), refresh);
  const addTransaction = (data: CreateTransactionData) => attempt(() => api.investments.addTransaction(data), refresh);
  const updateTransaction = (id: string, data: UpdateTransactionData) => attempt(() => api.investments.updateTransaction(id, data), refresh);
  const deleteTransaction = (id: string) => attempt(() => api.investments.removeTransaction(id), refresh);
  const updatePrice = (id: string, data: UpdatePriceData) => attempt(() => api.investments.updatePrice(id, data.price), refresh);
  const addDividend = (data: CreateDividendData) => attempt(() => api.investments.addDividend(data), refresh);
  const deleteDividend = (id: string) => attempt(() => api.investments.removeDividend(id), refresh);

  // Chiude la posizione, in tutto o in parte
  const closePosition = async (investmentId: string, data: ClosePositionData): Promise<{ success: boolean; error?: string }> => {
    const investment = investments.find(i => i.id === investmentId);
    const quantity = data.quantity || investment?.total_quantity || 0;
    if (quantity <= 0) return { success: false, error: 'Nessuna quantità da vendere' };
    return addTransaction({
      investment_id: investmentId,
      transaction_type: 'sell',
      transaction_date: data.transaction_date,
      quantity,
      price_per_unit: data.price_per_unit,
      fees: data.fees,
    });
  };

  const importFromCsv = async (rows: InvestmentImportRow[]): Promise<{ success: boolean; imported: number; updated: number; errors: string[] }> => {
    try {
      const result = await api.investments.importRows(rows);
      await refresh();
      return { success: result.errors.length === 0, ...result };
    } catch (err) {
      return { success: false, imported: 0, updated: 0, errors: [errorMessage(err)] };
    }
  };

  const importDividendsFromCsv = async (rows: DividendImportRow[]): Promise<{ success: boolean; imported: number; errors: string[] }> => {
    try {
      const result = await api.investments.importDividends(rows);
      await refresh();
      return { success: result.errors.length === 0, ...result };
    } catch (err) {
      return { success: false, imported: 0, errors: [errorMessage(err)] };
    }
  };

  // Calculated values
  const openInvestments = useMemo(() =>
    investments.filter(i => i.status === 'open' || i.status === 'partial'),
    [investments]
  );

  const closedInvestments = useMemo(() =>
    investments.filter(i => i.status === 'closed'),
    [investments]
  );

  const totalInvested = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.total_invested || 0), 0),
    [openInvestments]
  );

  const totalCurrentValue = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.current_value || 0), 0),
    [openInvestments]
  );

  const totalUnrealizedPnl = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.unrealized_pnl || 0), 0),
    [openInvestments]
  );

  const totalUnrealizedPnlPercent = useMemo(() => {
    const totalCost = openInvestments.reduce((sum, i) => sum + ((i.average_price || 0) * (i.total_quantity || 0)), 0);
    return totalCost > 0 ? (totalUnrealizedPnl / totalCost) * 100 : 0;
  }, [openInvestments, totalUnrealizedPnl]);

  const totalRealizedPnl = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.realized_pnl || 0), 0),
    [investments]
  );

  const totalFees = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_fees || 0), 0),
    [investments]
  );

  const totalDividendsGross = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_gross || 0), 0),
    [investments]
  );

  const totalDividendsNet = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_net || 0), 0),
    [investments]
  );

  const totalDividendsTax = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_tax || 0), 0),
    [investments]
  );

  // Group by category
  const investmentsByCategory = useMemo(() => {
    const grouped: Record<InvestmentCategory, {
      category: InvestmentCategory;
      count: number;
      totalValue: number;
      totalInvested: number;
      pnl: number;
      pnlPercent: number;
    }> = {} as Record<InvestmentCategory, {
      category: InvestmentCategory;
      count: number;
      totalValue: number;
      totalInvested: number;
      pnl: number;
      pnlPercent: number;
    }>;

    openInvestments.forEach(inv => {
      if (!grouped[inv.category]) {
        grouped[inv.category] = {
          category: inv.category,
          count: 0,
          totalValue: 0,
          totalInvested: 0,
          pnl: 0,
          pnlPercent: 0,
        };
      }
      grouped[inv.category].count++;
      grouped[inv.category].totalValue += inv.current_value || 0;
      grouped[inv.category].totalInvested += inv.total_invested || 0;
      grouped[inv.category].pnl += inv.unrealized_pnl || 0;
    });

    // Calculate percentage for each category
    Object.values(grouped).forEach(cat => {
      cat.pnlPercent = cat.totalInvested > 0 ? (cat.pnl / cat.totalInvested) * 100 : 0;
    });

    return Object.values(grouped).sort((a, b) => b.totalValue - a.totalValue);
  }, [openInvestments]);

  // Best and worst performers
  const bestPerformer = useMemo(() => {
    if (openInvestments.length === 0) return null;
    return openInvestments.reduce((best, inv) =>
      (inv.unrealized_pnl_percent || 0) > (best.unrealized_pnl_percent || 0) ? inv : best
    );
  }, [openInvestments]);

  const worstPerformer = useMemo(() => {
    if (openInvestments.length === 0) return null;
    return openInvestments.reduce((worst, inv) =>
      (inv.unrealized_pnl_percent || 0) < (worst.unrealized_pnl_percent || 0) ? inv : worst
    );
  }, [openInvestments]);

  return {
    investments,
    openInvestments,
    closedInvestments,
    loading,
    error,
    // Stats
    totalInvested,
    totalCurrentValue,
    totalUnrealizedPnl,
    totalUnrealizedPnlPercent,
    totalRealizedPnl,
    totalFees,
    totalDividendsGross,
    totalDividendsNet,
    totalDividendsTax,
    investmentsByCategory,
    bestPerformer,
    worstPerformer,
    // Price sync
    isSheetConfigured: isSheetConfigured(),
    lastSyncTime: getLastSyncTime(),
    // Actions
    createInvestment,
    updateInvestment,
    deleteInvestment,
    addTransaction,
    closePosition,
    updatePrice,
    addDividend,
    deleteDividend,
    updateTransaction,
    deleteTransaction,
    importFromCsv,
    importDividendsFromCsv,
    refreshInvestments: refresh,
    reload,
  };
};

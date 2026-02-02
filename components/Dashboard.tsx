
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { NetWorthChart } from './Charts/NetWorthChart';
import { AssetTable } from './AssetTable';
import { PortfolioBreakdown } from './PortfolioBreakdown';
import { NetWorthHistoryModal } from './NetWorthHistoryModal';
import { useBanks } from '../hooks/useBanks';
import { useIncomes } from '../hooks/useIncomes';
import { useExpenses } from '../hooks/useExpenses';
import { useNetWorthHistory } from '../hooks/useNetWorthHistory';
import { useOtherAssets } from '../hooks/useOtherAssets';
import { useLoans } from '../hooks/useLoans';
import { useInvestments } from '../hooks/useInvestments';
import { getCategoryIcon } from '../types/otherAsset';
import { getLoanPurposeIcon } from '../types/loan';
import { getCategoryIcon as getInvestmentCategoryIcon, getCategoryLabel } from '../types/investment';
import { FinancialAsset, AssetType, Page } from '../types';
import { TrendingUp, TrendingDown, Loader2, BarChart3, PiggyBank, History } from 'lucide-react';

interface DashboardProps {
  setCurrentPage: (page: Page) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setCurrentPage }) => {
  const { activeBanks, loading: banksLoading } = useBanks();
  const { incomes, currentMonthTotal: monthlyEarnings, loading: incomesLoading } = useIncomes();
  const { expenses, currentMonthTotal: monthlySpending, loading: expensesLoading } = useExpenses();
  const { history: netWorthHistory, loading: netWorthLoading, saveNetWorth, refetch: refetchNetWorthHistory } = useNetWorthHistory();
  const { assets: otherAssets, categories: otherAssetCategories, totalValue: otherAssetsTotal, loading: otherAssetsLoading } = useOtherAssets();
  const { loans, totalRemainingDebt, loading: loansLoading } = useLoans();
  const { openInvestments, totalCurrentValue: investmentsTotal, loading: investmentsLoading } = useInvestments();

  // Modal state
  const [showNetWorthHistoryModal, setShowNetWorthHistoryModal] = useState(false);

  // Timeframe state for charts
  const [incomeExpenseTimeframe, setIncomeExpenseTimeframe] = useState<'3' | '6' | '12' | 'all'>('6');
  const [savingsTimeframe, setSavingsTimeframe] = useState<'3' | '6' | '12' | 'all'>('6');

  // Convert banks, other assets, and loans to FinancialAsset format
  const assets = useMemo<FinancialAsset[]>(() => {
    const bankAssets: FinancialAsset[] = activeBanks.map(bank => ({
      id: bank.id,
      name: bank.name,
      type: AssetType.BANK,
      value: bank.balance,
      icon: bank.icon,
      category: 'Liquidità' as const,
      isHidden: false,
    }));

    const otherAssetsFormatted: FinancialAsset[] = otherAssets.map(asset => {
      const gainLoss = asset.current_value - asset.purchase_price;
      const changePercent = asset.purchase_price > 0
        ? ((asset.current_value - asset.purchase_price) / asset.purchase_price) * 100
        : 0;
      return {
        id: asset.id,
        name: asset.name,
        type: AssetType.OTHER,
        value: asset.current_value,
        icon: getCategoryIcon(asset.category, otherAssetCategories),
        category: asset.category as any,
        changePercent: Math.round(changePercent * 10) / 10,
        changeValue: gainLoss,
        isHidden: false,
      };
    });

    // Add loans as negative assets (debts)
    const loanAssets: FinancialAsset[] = loans
      .filter(loan => !loan.is_completed)
      .map(loan => {
        const remaining = (loan.payments || [])
          .filter(p => !p.is_paid)
          .reduce((sum, p) => sum + p.amount, 0);
        return {
          id: loan.id,
          name: `${loan.institution} - ${loan.purpose}`,
          type: AssetType.LOAN,
          value: -remaining, // Negative value for debts
          icon: getLoanPurposeIcon(loan.purpose),
          remainingAmount: remaining,
          isHidden: false,
        };
      });

    // Add investments
    const investmentAssets: FinancialAsset[] = openInvestments.map(inv => {
      const pnlPercent = inv.unrealized_pnl_percent || 0;
      return {
        id: inv.id,
        name: `${inv.asset_name} (${inv.isin_ticker})`,
        type: AssetType.INVESTMENT,
        value: inv.current_value || 0,
        icon: getInvestmentCategoryIcon(inv.category),
        category: getCategoryLabel(inv.category) as any,
        changePercent: Math.round(pnlPercent * 10) / 10,
        changeValue: inv.unrealized_pnl || 0,
        isHidden: false,
      };
    });

    return [...bankAssets, ...investmentAssets, ...otherAssetsFormatted, ...loanAssets];
  }, [activeBanks, otherAssets, loans, openInvestments]);

  // Calculate metrics from real data
  const totalAssetsValue = useMemo(() => {
    // Only positive values (banks + other assets, excluding loans)
    return assets
      .filter(a => a.type !== AssetType.LOAN)
      .reduce((acc, curr) => acc + (curr.value > 0 ? curr.value : 0), 0);
  }, [assets]);

  const totalDebts = useMemo(() => {
    // Sum of all loan remaining amounts
    return totalRemainingDebt;
  }, [totalRemainingDebt]);

  const netWorth = totalAssetsValue - totalDebts;

  // Ref to avoid saveNetWorth in useEffect dependencies (prevents re-renders)
  const saveNetWorthRef = useRef(saveNetWorth);
  saveNetWorthRef.current = saveNetWorth;

  // Save total assets value to history when it changes
  useEffect(() => {
    if (!banksLoading && !otherAssetsLoading && !loansLoading && !investmentsLoading && totalAssetsValue !== 0) {
      saveNetWorthRef.current(totalAssetsValue);
    }
  }, [totalAssetsValue, banksLoading, otherAssetsLoading, loansLoading, investmentsLoading]);

  // Calculate monthly savings (entrate - uscite)
  const monthlySavings = monthlyEarnings - monthlySpending;

  // Calculate data for income/expense chart - from today's date spanning across years
  const incomeExpenseChartData = useMemo(() => {
    const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    const now = new Date();

    // Determine start date based on timeframe
    let startDate: Date;
    if (incomeExpenseTimeframe === 'all') {
      // Find earliest date from incomes and expenses
      let earliest = now;
      incomes.forEach((income) => {
        const d = new Date(income.date);
        if (d < earliest) earliest = d;
      });
      expenses.forEach((expense) => {
        const d = new Date(expense.date);
        if (d < earliest) earliest = d;
      });
      startDate = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
    } else {
      const monthsCount = parseInt(incomeExpenseTimeframe);
      startDate = new Date(now.getFullYear(), now.getMonth() - monthsCount + 1, 1);
    }

    // Create array of months from startDate to now
    const months: { label: string; entrate: number; uscite: number; year: number; monthIndex: number }[] = [];
    const current = new Date(startDate);

    while (current <= now) {
      months.push({
        label: `${monthNames[current.getMonth()]} ${current.getFullYear().toString().slice(-2)}`,
        entrate: 0,
        uscite: 0,
        year: current.getFullYear(),
        monthIndex: current.getMonth(),
      });
      current.setMonth(current.getMonth() + 1);
    }

    incomes.forEach((income) => {
      const incomeDate = new Date(income.date);
      const monthEntry = months.find(
        (m) => m.monthIndex === incomeDate.getMonth() && m.year === incomeDate.getFullYear()
      );
      if (monthEntry) {
        monthEntry.entrate += income.amount;
      }
    });

    expenses.forEach((expense) => {
      const expenseDate = new Date(expense.date);
      const monthEntry = months.find(
        (m) => m.monthIndex === expenseDate.getMonth() && m.year === expenseDate.getFullYear()
      );
      if (monthEntry) {
        monthEntry.uscite += expense.amount;
      }
    });

    return months.map(({ label, entrate, uscite }) => ({ month: label, entrate, uscite }));
  }, [incomes, expenses, incomeExpenseTimeframe]);

  // Calculate data for savings chart - from today's date spanning across years
  const savingsChartData = useMemo(() => {
    const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    const now = new Date();

    // Determine start date based on timeframe
    let startDate: Date;
    if (savingsTimeframe === 'all') {
      // Find earliest date from incomes and expenses
      let earliest = now;
      incomes.forEach((income) => {
        const d = new Date(income.date);
        if (d < earliest) earliest = d;
      });
      expenses.forEach((expense) => {
        const d = new Date(expense.date);
        if (d < earliest) earliest = d;
      });
      startDate = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
    } else {
      const monthsCount = parseInt(savingsTimeframe);
      startDate = new Date(now.getFullYear(), now.getMonth() - monthsCount + 1, 1);
    }

    // Create array of months from startDate to now
    const months: { label: string; risparmio: number; year: number; monthIndex: number }[] = [];
    const current = new Date(startDate);

    while (current <= now) {
      months.push({
        label: `${monthNames[current.getMonth()]} ${current.getFullYear().toString().slice(-2)}`,
        risparmio: 0,
        year: current.getFullYear(),
        monthIndex: current.getMonth(),
      });
      current.setMonth(current.getMonth() + 1);
    }

    // Calculate income and expense for each month
    const monthlyIncomes: Record<string, number> = {};
    const monthlyExpensesMap: Record<string, number> = {};

    incomes.forEach((income) => {
      const incomeDate = new Date(income.date);
      const key = `${incomeDate.getFullYear()}-${incomeDate.getMonth()}`;
      monthlyIncomes[key] = (monthlyIncomes[key] || 0) + income.amount;
    });

    expenses.forEach((expense) => {
      const expenseDate = new Date(expense.date);
      const key = `${expenseDate.getFullYear()}-${expenseDate.getMonth()}`;
      monthlyExpensesMap[key] = (monthlyExpensesMap[key] || 0) + expense.amount;
    });

    months.forEach((month) => {
      const key = `${month.year}-${month.monthIndex}`;
      const income = monthlyIncomes[key] || 0;
      const expense = monthlyExpensesMap[key] || 0;
      month.risparmio = income - expense;
    });

    return months.map(({ label, risparmio }) => ({ month: label, risparmio }));
  }, [incomes, expenses, savingsTimeframe]);

  // Custom tooltip for income/expense chart
  const IncomeExpenseTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg p-3 shadow-lg">
          <p className="text-gray-400 text-xs mb-2">{label}</p>
          <p className="text-emerald-400 text-sm">
            Entrate: € {payload[0]?.value?.toLocaleString('it-IT', { minimumFractionDigits: 2 }) || '0,00'}
          </p>
          <p className="text-red-400 text-sm">
            Uscite: € {payload[1]?.value?.toLocaleString('it-IT', { minimumFractionDigits: 2 }) || '0,00'}
          </p>
        </div>
      );
    }
    return null;
  };

  // Custom tooltip for savings chart
  const SavingsTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const value = payload[0]?.value || 0;
      const isPositive = value >= 0;
      return (
        <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg p-3 shadow-lg">
          <p className="text-gray-400 text-xs mb-1">{label}</p>
          <p className={`text-sm font-semibold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
            {isPositive ? '+' : ''}€ {value.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </p>
        </div>
      );
    }
    return null;
  };

  if (banksLoading || incomesLoading || expensesLoading || netWorthLoading || otherAssetsLoading || loansLoading || investmentsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Section: Quick Metrics & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="lg:col-span-3 flex flex-col gap-4 sm:gap-6">
          {/* Metrics Cards - 2 columns on mobile, 3 on tablet+ */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            <div className="p-3 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl col-span-2 md:col-span-1">
              <p className="text-zinc-500 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">Patrimonio Netto</p>
              <div className="flex items-end justify-between">
                <h3 className="text-xl sm:text-2xl font-bold text-white">€{netWorth.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</h3>
                {netWorth > 0 && (
                  <span className="text-emerald-400 text-[10px] sm:text-xs flex items-center mb-1">
                    <TrendingUp size={12} className="mr-1" /> Attivo
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">Totale Asset</p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between">
                <h3 className="text-lg sm:text-2xl font-bold text-white">€{totalAssetsValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</h3>
                <span className="text-zinc-600 text-[9px] sm:text-[10px] uppercase font-bold mt-1 sm:mt-0 sm:mb-1">Attività</span>
              </div>
            </div>
            <div className="p-3 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">Totale Debiti</p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between">
                <h3 className={`text-lg sm:text-2xl font-bold ${totalDebts > 0 ? 'text-red-500' : 'text-white'}`}>
                  €{totalDebts.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                </h3>
                {totalDebts > 0 && (
                  <span className="text-red-400 text-[10px] sm:text-xs flex items-center mt-1 sm:mt-0 sm:mb-1">
                    <TrendingDown size={12} className="mr-1" /> Passivo
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-widest">Andamento Asset</h4>
              <button
                onClick={() => setShowNetWorthHistoryModal(true)}
                className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors"
              >
                <History size={12} />
                <span className="hidden xs:inline">Storico</span>
              </button>
            </div>
            <div className="flex-1 min-h-[220px] sm:min-h-[280px]">
               <NetWorthChart currentNetWorth={totalAssetsValue} history={netWorthHistory} />
            </div>
          </div>
        </div>

        {/* Right Block: Portfolio & Quick Info */}
        <div className="flex flex-col gap-4 sm:gap-6">
          {/* Portfolio breakdown - hidden on mobile, shown on lg+ */}
          <div className="hidden lg:block p-5 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
             <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Ripartizione Portfolio</h4>
             <PortfolioBreakdown assets={assets} />
          </div>

          {/* Monthly stats - always visible */}
          <div className="p-4 sm:p-5 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl flex-1">
            {/* Mobile: grid layout, Desktop: vertical layout */}
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-4 lg:gap-0">
              <div className="lg:mb-4">
                <p className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Uscite mese</p>
                <button onClick={() => setCurrentPage('uscite')} className="group text-base sm:text-lg font-bold text-red-400 hover:text-red-300 transition-colors flex items-center">
                   €{monthlySpending.toLocaleString('it-IT', { minimumFractionDigits: 0 })}
                   <ArrowUpRight size={14} className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                </button>
              </div>
              <div className="lg:mb-4">
                <p className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Entrate mese</p>
                <button onClick={() => setCurrentPage('entrate')} className="group text-base sm:text-lg font-bold text-emerald-400 hover:text-emerald-300 transition-colors flex items-center">
                   €{monthlyEarnings.toLocaleString('it-IT', { minimumFractionDigits: 0 })}
                   <ArrowUpRight size={14} className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                </button>
              </div>
              <div className="lg:pt-4 lg:border-t lg:border-zinc-800">
                <p className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Risparmio</p>
                <p className={`text-base sm:text-lg font-bold ${monthlySavings >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                   {monthlySavings >= 0 ? '+' : ''}€{monthlySavings.toLocaleString('it-IT', { minimumFractionDigits: 0 })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Bottom Block: Asset List */}
      <div className="p-4 sm:p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-6">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-widest">Asset & Finanze</h4>
            {assets.length > 0 && (
              <span className="text-[10px] text-zinc-500 bg-zinc-800 px-2 py-0.5 rounded-full">{assets.length}</span>
            )}
          </div>
          {/* Mobile: horizontal scroll buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
            <button
              onClick={() => setCurrentPage('banche')}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] sm:text-xs text-emerald-400 hover:text-emerald-300 font-bold uppercase bg-emerald-500/10 rounded-full whitespace-nowrap"
            >
              Banche
            </button>
            <button
              onClick={() => setCurrentPage('investimenti')}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] sm:text-xs text-emerald-400 hover:text-emerald-300 font-bold uppercase bg-emerald-500/10 rounded-full whitespace-nowrap"
            >
              Investimenti
            </button>
            <button
              onClick={() => setCurrentPage('altre_attivita')}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] sm:text-xs text-emerald-400 hover:text-emerald-300 font-bold uppercase bg-emerald-500/10 rounded-full whitespace-nowrap"
            >
              Altre Attività
            </button>
            <button
              onClick={() => setCurrentPage('prestiti')}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] sm:text-xs text-blue-400 hover:text-blue-300 font-bold uppercase bg-blue-500/10 rounded-full whitespace-nowrap"
            >
              Prestiti
            </button>
          </div>
        </div>
        <AssetTable assets={assets} />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Income vs Expenses Chart */}
        <div className="p-4 sm:p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
              <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-widest">Entrate vs Uscite</h4>
            </div>
            <div className="flex rounded-lg overflow-hidden border border-gray-700">
              {(['3', '6', '12', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setIncomeExpenseTimeframe(tf)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium transition-colors ${
                    incomeExpenseTimeframe === tf
                      ? 'bg-emerald-500 text-black'
                      : 'bg-[#1a1a1a] text-gray-400 hover:text-white'
                  }`}
                >
                  {tf === 'all' ? 'Tutto' : `${tf}M`}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[220px] sm:h-[280px] w-full -ml-2 sm:ml-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeExpenseChartData} margin={{ top: 10, right: 5, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#9ca3af', fontSize: 9 }}
                  axisLine={{ stroke: '#333' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: '#9ca3af', fontSize: 9 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `€${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`}
                  width={45}
                />
                <Tooltip content={<IncomeExpenseTooltip />} cursor={false} />
                <Bar dataKey="entrate" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="uscite" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Custom Legend */}
          <div className="mt-3 sm:mt-4 flex items-center justify-center gap-4 sm:gap-6">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-emerald-500" />
              <span className="text-[10px] sm:text-xs text-gray-400">Entrate</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-red-500" />
              <span className="text-[10px] sm:text-xs text-gray-400">Uscite</span>
            </div>
          </div>
        </div>

        {/* Savings Chart */}
        <div className="p-4 sm:p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-6">
            <div className="flex items-center gap-2">
              <PiggyBank className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
              <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-widest">Risparmi Mensili</h4>
            </div>
            <div className="flex rounded-lg overflow-hidden border border-gray-700">
              {(['3', '6', '12', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setSavingsTimeframe(tf)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium transition-colors ${
                    savingsTimeframe === tf
                      ? 'bg-emerald-500 text-black'
                      : 'bg-[#1a1a1a] text-gray-400 hover:text-white'
                  }`}
                >
                  {tf === 'all' ? 'Tutto' : `${tf}M`}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[220px] sm:h-[280px] w-full -ml-2 sm:ml-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={savingsChartData} margin={{ top: 10, right: 5, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSavingsPositive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#9ca3af', fontSize: 9 }}
                  axisLine={{ stroke: '#333' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: '#9ca3af', fontSize: 9 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => {
                    const absValue = Math.abs(value);
                    const formatted = absValue >= 1000 ? `${(absValue / 1000).toFixed(0)}k` : absValue;
                    return value < 0 ? `-€${formatted}` : `€${formatted}`;
                  }}
                  width={45}
                />
                <Tooltip content={<SavingsTooltip />} cursor={false} />
                <Area
                  type="monotone"
                  dataKey="risparmio"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#colorSavingsPositive)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {/* Custom Legend */}
          <div className="mt-3 sm:mt-4 flex items-center justify-center gap-4 sm:gap-6">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-emerald-500" />
              <span className="text-[10px] sm:text-xs text-gray-400">Positivo</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-500" />
              <span className="text-[10px] sm:text-xs text-gray-400">Negativo</span>
            </div>
          </div>
        </div>
      </div>

      {/* Net Worth History Modal */}
      <NetWorthHistoryModal
        isOpen={showNetWorthHistoryModal}
        onClose={() => setShowNetWorthHistoryModal(false)}
        history={netWorthHistory}
        onHistoryUpdated={refetchNetWorthHistory}
      />
    </div>
  );
};

const ArrowUpRight: React.FC<{size: number, className: string}> = ({size, className}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="7" y1="17" x2="17" y2="7"></line>
    <polyline points="7 7 17 7 17 17"></polyline>
  </svg>
);

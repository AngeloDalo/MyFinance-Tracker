
import React, { useMemo } from 'react';
import { NetWorthChart } from './Charts/NetWorthChart';
import { AssetTable } from './AssetTable';
import { PortfolioBreakdown } from './PortfolioBreakdown';
import { useBanks } from '../hooks/useBanks';
import { FinancialAsset, AssetType, Page } from '../types';
import { TrendingUp, TrendingDown, Clock, Plus, Loader2 } from 'lucide-react';

interface DashboardProps {
  setCurrentPage: (page: Page) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setCurrentPage }) => {
  const { activeBanks, loading: banksLoading, totalBalance } = useBanks();

  // Convert banks to FinancialAsset format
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

    // TODO: Add investments, loans, and other assets when those features are implemented
    // For now, only show banks (Liquidità)

    return bankAssets;
  }, [activeBanks]);

  // Calculate metrics from real data
  const totalAssetsValue = useMemo(() => {
    return assets.reduce((acc, curr) => acc + (curr.value > 0 ? curr.value : 0), 0);
  }, [assets]);

  const totalDebts = useMemo(() => {
    return assets.reduce((acc, curr) => acc + (curr.value < 0 ? Math.abs(curr.value) : 0), 0);
  }, [assets]);

  const netWorth = totalAssetsValue - totalDebts;

  // TODO: Calculate from real expenses/incomes when implemented
  const monthlySpending = 0;
  const monthlyEarnings = 0;
  const fixedExpenses = 0;

  if (banksLoading) {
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
    <div className="space-y-6">
      {/* Top Section: Quick Metrics & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Patrimonio Netto</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl font-bold text-white">€{netWorth.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</h3>
                {netWorth > 0 && (
                  <span className="text-emerald-400 text-xs flex items-center mb-1">
                    <TrendingUp size={12} className="mr-1" /> Attivo
                  </span>
                )}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Totale Asset</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl font-bold text-white">€{totalAssetsValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</h3>
                <span className="text-zinc-600 text-[10px] uppercase font-bold mb-1">Attività Lorde</span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Totale Debiti</p>
              <div className="flex items-end justify-between">
                <h3 className={`text-2xl font-bold ${totalDebts > 0 ? 'text-red-500' : 'text-white'}`}>
                  €{totalDebts.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                </h3>
                {totalDebts > 0 && (
                  <span className="text-red-400 text-xs flex items-center mb-1">
                    <TrendingDown size={12} className="mr-1" /> Passivo
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-sm font-bold text-white uppercase tracking-widest">Andamento Patrimoniale</h4>
              <div className="flex space-x-2">
                <button className="px-3 py-1 text-[10px] font-bold bg-zinc-800 text-zinc-400 rounded-md hover:text-white">Confronta Anni</button>
                <button className="px-3 py-1 text-[10px] font-bold bg-emerald-500 text-black rounded-md">Esporta Report</button>
              </div>
            </div>
            <div className="h-[300px] w-full">
               <NetWorthChart currentNetWorth={netWorth} />
            </div>
          </div>
        </div>

        {/* Right Block: Portfolio & Quick Info */}
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
             <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Ripartizione Portfolio</h4>
             <PortfolioBreakdown assets={assets} />
          </div>

          <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl flex flex-col space-y-4">
             <div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Spese del mese</p>
                <button onClick={() => setCurrentPage('uscite')} className="group text-lg font-bold text-white hover:text-emerald-400 transition-colors flex items-center">
                   €{monthlySpending.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                   <ArrowUpRight size={14} className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
                {monthlySpending === 0 && (
                  <p className="text-[10px] text-zinc-600 mt-1">Nessuna spesa registrata</p>
                )}
             </div>
             <div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Entrate del mese</p>
                <button onClick={() => setCurrentPage('entrate')} className="group text-lg font-bold text-white hover:text-emerald-400 transition-colors flex items-center">
                   €{monthlyEarnings.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                   <ArrowUpRight size={14} className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
                {monthlyEarnings === 0 && (
                  <p className="text-[10px] text-zinc-600 mt-1">Nessuna entrata registrata</p>
                )}
             </div>
             <div className="pt-4 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                   <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Spese Fisse</p>
                   <Clock size={12} className="text-zinc-600" />
                </div>
                <p className="text-sm font-semibold text-zinc-300">€{fixedExpenses.toLocaleString('it-IT', { minimumFractionDigits: 2 })} / mese</p>
                <p className="text-[10px] text-zinc-600 mt-1">Impostate come ricorrenti</p>
             </div>
          </div>

          <button
            onClick={() => setCurrentPage('uscite')}
            className="w-full py-3 rounded-xl bg-emerald-500 text-black font-bold uppercase tracking-widest text-xs flex items-center justify-center hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/10"
          >
            <Plus size={16} className="mr-2" /> Aggiungi Movimento
          </button>
        </div>
      </div>

      {/* Main Bottom Block: Asset List */}
      <div className="p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-sm font-bold text-white uppercase tracking-widest">Asset & Finanze</h4>
          <div className="flex items-center gap-4">
            {assets.length > 0 && (
              <span className="text-[10px] text-zinc-500">{assets.length} asset totali</span>
            )}
            <button
              onClick={() => setCurrentPage('banche')}
              className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold uppercase"
            >
              Gestisci Banche
            </button>
          </div>
        </div>
        <AssetTable assets={assets} />
      </div>
    </div>
  );
};

const ArrowUpRight: React.FC<{size: number, className: string}> = ({size, className}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="7" y1="17" x2="17" y2="7"></line>
    <polyline points="7 7 17 7 17 17"></polyline>
  </svg>
);

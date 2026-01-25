
import React, { useState } from 'react';
import { NetWorthChart } from './Charts/NetWorthChart';
import { AssetTable } from './AssetTable';
import { PortfolioBreakdown } from './PortfolioBreakdown';
import { INITIAL_ASSETS } from '../constants';
import { FinancialAsset, Page } from '../types';
import { TrendingUp, TrendingDown, Clock, Plus } from 'lucide-react';

interface DashboardProps {
  setCurrentPage: (page: Page) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setCurrentPage }) => {
  const [assets] = useState<FinancialAsset[]>(INITIAL_ASSETS);

  // Simplified summary metrics
  const totalAssetsValue = assets.reduce((acc, curr) => acc + (curr.value > 0 ? curr.value : 0), 0);
  const totalDebts = assets.reduce((acc, curr) => acc + (curr.value < 0 ? Math.abs(curr.value) : 0), 0);
  const netWorth = totalAssetsValue - totalDebts;

  const monthlySpending = 1845.20;
  const monthlyEarnings = 3250.00;
  const fixedExpenses = 950.00;

  return (
    <div className="space-y-6">
      {/* Top Section: Quick Metrics & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Patrimonio Netto</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl font-bold text-white">€{netWorth.toLocaleString('it-IT')}</h3>
                <span className="text-emerald-400 text-xs flex items-center mb-1">
                  <TrendingUp size={12} className="mr-1" /> +2.4%
                </span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Totale Asset</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl font-bold text-white">€{totalAssetsValue.toLocaleString('it-IT')}</h3>
                <span className="text-zinc-600 text-[10px] uppercase font-bold mb-1">Attività Lorde</span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Totale Debiti</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl font-bold text-red-500">€{totalDebts.toLocaleString('it-IT')}</h3>
                <span className="text-red-400 text-xs flex items-center mb-1">
                  <TrendingDown size={12} className="mr-1" /> -0.8%
                </span>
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
               <NetWorthChart />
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
                   €{monthlySpending.toLocaleString('it-IT')}
                   <ArrowUpRight size={14} className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
             </div>
             <div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Entrate del mese</p>
                <button onClick={() => setCurrentPage('entrate')} className="group text-lg font-bold text-white hover:text-emerald-400 transition-colors flex items-center">
                   €{monthlyEarnings.toLocaleString('it-IT')}
                   <ArrowUpRight size={14} className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
             </div>
             <div className="pt-4 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                   <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Spese Fisse</p>
                   <Clock size={12} className="text-zinc-600" />
                </div>
                <p className="text-sm font-semibold text-zinc-300">€{fixedExpenses.toLocaleString('it-IT')} / mese</p>
                <p className="text-[10px] text-zinc-600 mt-1">Impostate come ricorrenti</p>
             </div>
          </div>

          <button className="w-full py-3 rounded-xl bg-emerald-500 text-black font-bold uppercase tracking-widest text-xs flex items-center justify-center hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/10">
            <Plus size={16} className="mr-2" /> Aggiungi Movimento
          </button>
        </div>
      </div>

      {/* Main Bottom Block: Asset List */}
      <div className="p-6 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-sm font-bold text-white uppercase tracking-widest">Asset & Finanze</h4>
          <div className="text-[10px] text-zinc-500 italic">Clicca l'occhio per nascondere i valori sensibili</div>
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

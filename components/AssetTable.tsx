
import React, { useState, useMemo } from 'react';
import { FinancialAsset, AssetType } from '../types';
import { Eye, EyeOff, ArrowUpDown, TrendingUp, TrendingDown, Info, ChevronDown } from 'lucide-react';

interface AssetTableProps {
  assets: FinancialAsset[];
}

export const AssetTable: React.FC<AssetTableProps> = ({ assets: initialAssets }) => {
  const [sortKey, setSortKey] = useState<keyof FinancialAsset>('value');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [hiddenAssets, setHiddenAssets] = useState<Set<string>>(new Set());

  // Sort assets based on current sort key and direction
  const assets = useMemo(() => {
    return [...initialAssets].sort((a, b) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [initialAssets, sortKey, sortDirection]);

  const toggleVisibility = (id: string) => {
    const newHidden = new Set(hiddenAssets);
    if (newHidden.has(id)) newHidden.delete(id);
    else newHidden.add(id);
    setHiddenAssets(newHidden);
  };

  const handleSort = (key: keyof FinancialAsset) => {
    if (sortKey === key) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  if (assets.length === 0) {
    return (
      <div className="py-12 sm:py-20 flex flex-col items-center justify-center text-zinc-600 space-y-4">
        <Info size={40} className="sm:w-12 sm:h-12" />
        <div className="text-center px-4">
          <p className="text-base sm:text-lg font-medium">Nessun dato disponibile</p>
          <p className="text-xs sm:text-sm">Inizia ad aggiungere i tuoi conti e investimenti per visualizzarli qui.</p>
        </div>
        <button className="px-4 sm:px-6 py-2 text-sm bg-zinc-800 text-white rounded-lg hover:bg-zinc-700">Aggiungi Primo Asset</button>
      </div>
    );
  }

  // Mobile Card View
  const MobileCardView = () => (
    <div className="md:hidden space-y-3">
      {/* Mobile Sort Dropdown */}
      <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
        <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Ordina per:</span>
        <button
          onClick={() => handleSort('name')}
          className={`px-2 py-1 text-[10px] rounded-full transition-colors ${sortKey === 'name' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}
        >
          Nome
        </button>
        <button
          onClick={() => handleSort('type')}
          className={`px-2 py-1 text-[10px] rounded-full transition-colors ${sortKey === 'type' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}
        >
          Tipo
        </button>
        <button
          onClick={() => handleSort('value')}
          className={`px-2 py-1 text-[10px] rounded-full transition-colors ${sortKey === 'value' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}
        >
          Valore
        </button>
      </div>

      {assets.map((asset) => (
        <div
          key={asset.id}
          className="bg-zinc-800/30 rounded-xl p-3 border border-zinc-800"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {asset.icon && <span className="text-xl flex-shrink-0">{asset.icon}</span>}
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">{asset.name}</p>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">{asset.type}</p>
              </div>
            </div>
            <button
              onClick={() => toggleVisibility(asset.id)}
              className="p-1.5 text-zinc-600 hover:text-emerald-400 transition-colors rounded-lg bg-zinc-800/50 flex-shrink-0"
              aria-label={hiddenAssets.has(asset.id) ? "Mostra valore" : "Nascondi valore"}
            >
              {hiddenAssets.has(asset.id) ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
          </div>

          <div className="flex items-end justify-between mt-3 pt-2 border-t border-zinc-800/50">
            <div>
              <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">Valore</p>
              {hiddenAssets.has(asset.id) ? (
                <p className="text-base font-bold font-mono text-white">******</p>
              ) : (
                <p className={`text-base font-bold font-mono ${asset.value < 0 ? 'text-red-500' : 'text-white'}`}>
                  €{Math.abs(asset.value).toLocaleString('it-IT')}
                </p>
              )}
            </div>

            <div className="text-right">
              {(asset.type === AssetType.INVESTMENT || asset.type === AssetType.OTHER) && asset.changePercent !== undefined && (
                <div className="flex flex-col items-end">
                  <span className={`flex items-center text-xs font-bold ${asset.changePercent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {asset.changePercent >= 0 ? <TrendingUp size={12} className="mr-1" /> : <TrendingDown size={12} className="mr-1" />}
                    {asset.changePercent >= 0 ? '+' : ''}{asset.changePercent}%
                  </span>
                  <span className="text-[10px] text-zinc-600 font-bold">
                    {asset.changeValue !== undefined && asset.changeValue >= 0 ? '+' : ''}€{asset.changeValue?.toLocaleString('it-IT')}
                  </span>
                </div>
              )}
              {asset.type === AssetType.LOAN && asset.remainingAmount !== undefined && (
                <div className="flex flex-col items-end">
                  <span className="text-red-400 text-xs font-bold">Debito residuo</span>
                  <span className="text-[10px] text-zinc-500">Da estinguere</span>
                </div>
              )}
              {asset.type === AssetType.BANK && (
                <span className="text-zinc-600 text-xs">Liquidita</span>
              )}
              {asset.type === AssetType.OTHER && asset.changePercent === undefined && (
                <span className="text-zinc-600 text-xs">-</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  // Desktop Table View
  const DesktopTableView = () => (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-zinc-800">
          <tr className="text-[10px] text-zinc-500 uppercase tracking-widest">
            <th className="pb-3 px-2 font-bold cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('name')}>
              Nome Asset <ArrowUpDown size={10} className="inline ml-1" />
            </th>
            <th className="pb-3 px-2 font-bold cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('type')}>
              Tipologia <ArrowUpDown size={10} className="inline ml-1" />
            </th>
            <th className="pb-3 px-2 font-bold text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('value')}>
              Valore Attuale <ArrowUpDown size={10} className="inline ml-1" />
            </th>
            <th className="pb-3 px-2 font-bold text-right">Performance / Rimanente</th>
            <th className="pb-3 px-2 text-right">Azioni</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {assets.map((asset) => (
            <tr key={asset.id} className="group hover:bg-white/[0.02] transition-colors">
              <td className="py-4 px-2 text-sm font-medium text-white">
                <div className="flex items-center gap-2">
                  {asset.icon && <span className="text-lg">{asset.icon}</span>}
                  {asset.name}
                </div>
              </td>
              <td className="py-4 px-2 text-xs text-zinc-500 font-bold uppercase tracking-wider">{asset.type}</td>
              <td className="py-4 px-2 text-sm font-mono text-right font-bold">
                {hiddenAssets.has(asset.id) ? '******' : (
                  <span className={asset.value < 0 ? 'text-red-500' : 'text-white'}>
                    €{Math.abs(asset.value).toLocaleString('it-IT')}
                  </span>
                )}
              </td>
              <td className="py-4 px-2 text-sm text-right">
                {(asset.type === AssetType.INVESTMENT || asset.type === AssetType.OTHER) && asset.changePercent !== undefined && (
                   <div className="flex flex-col items-end">
                      <span className={`flex items-center text-xs font-bold ${asset.changePercent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {asset.changePercent >= 0 ? <TrendingUp size={12} className="mr-1" /> : <TrendingDown size={12} className="mr-1" />}
                        {asset.changePercent >= 0 ? '+' : ''}{asset.changePercent}%
                      </span>
                      <span className="text-[10px] text-zinc-600 font-bold tracking-tight">
                         {asset.changeValue !== undefined && asset.changeValue >= 0 ? '+' : ''}€{asset.changeValue?.toLocaleString('it-IT')}
                      </span>
                   </div>
                )}
                {asset.type === AssetType.LOAN && asset.remainingAmount !== undefined && (
                   <div className="flex flex-col items-end">
                      <span className="text-red-400 text-xs font-bold">Debito residuo</span>
                      <span className="text-[10px] text-zinc-500">Da estinguere</span>
                   </div>
                )}
                {asset.type === AssetType.BANK && (
                   <span className="text-zinc-600 text-xs">-</span>
                )}
                {asset.type === AssetType.OTHER && asset.changePercent === undefined && (
                   <span className="text-zinc-600 text-xs">-</span>
                )}
              </td>
              <td className="py-4 px-2 text-right">
                <button
                  onClick={() => toggleVisibility(asset.id)}
                  className="p-1.5 text-zinc-600 hover:text-emerald-400 transition-colors rounded-lg bg-zinc-800/50"
                  aria-label={hiddenAssets.has(asset.id) ? "Mostra valore" : "Nascondi valore"}
                >
                  {hiddenAssets.has(asset.id) ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <MobileCardView />
      <DesktopTableView />
    </>
  );
};

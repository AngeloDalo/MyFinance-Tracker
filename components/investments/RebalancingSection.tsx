import React, { useState, useMemo, useEffect } from 'react';
import {
  Scale,
  ChevronDown,
  Save,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Check,
  Pencil,
} from 'lucide-react';
import type { Investment } from '../../types/investment';
import { getCategoryIcon } from '../../types/investment';

interface RebalancingSectionProps {
  investments: Investment[];
  totalValue: number;
  hideAmounts: boolean;
}

interface TargetAllocation {
  investmentId: string;
  targetPercent: number;
}

const STORAGE_KEY = 'investment-target-allocations';

export const RebalancingSection: React.FC<RebalancingSectionProps> = ({
  investments,
  totalValue,
  hideAmounts,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [targetAllocations, setTargetAllocations] = useState<Record<string, number>>({});
  const [tempAllocations, setTempAllocations] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(false);

  // Only consider open/partial positions
  const activeInvestments = useMemo(() =>
    investments.filter(i => i.status === 'open' || i.status === 'partial'),
    [investments]
  );

  // Load saved allocations from localStorage
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setTargetAllocations(parsed);
      } catch (e) {
        console.error('Error parsing saved allocations:', e);
      }
    }
  }, []);

  // Calculate current allocation percentages
  const currentAllocations = useMemo(() => {
    const allocations: Record<string, { percent: number; value: number }> = {};
    activeInvestments.forEach(inv => {
      const value = inv.current_value || 0;
      allocations[inv.id] = {
        value,
        percent: totalValue > 0 ? (value / totalValue) * 100 : 0,
      };
    });
    return allocations;
  }, [activeInvestments, totalValue]);

  // Calculate rebalancing recommendations
  const recommendations = useMemo(() => {
    const results: {
      investment: Investment;
      currentPercent: number;
      currentValue: number;
      targetPercent: number;
      targetValue: number;
      difference: number;
      differencePercent: number;
      action: 'buy' | 'sell' | 'hold';
    }[] = [];

    activeInvestments.forEach(inv => {
      const current = currentAllocations[inv.id] || { percent: 0, value: 0 };
      const targetPercent = targetAllocations[inv.id] || 0;
      const targetValue = (targetPercent / 100) * totalValue;
      const difference = targetValue - current.value;
      const differencePercent = targetPercent - current.percent;

      let action: 'buy' | 'sell' | 'hold' = 'hold';
      if (Math.abs(differencePercent) > 0.5) { // Threshold of 0.5%
        action = difference > 0 ? 'buy' : 'sell';
      }

      results.push({
        investment: inv,
        currentPercent: current.percent,
        currentValue: current.value,
        targetPercent,
        targetValue,
        difference,
        differencePercent,
        action,
      });
    });

    // Sort by absolute difference (biggest changes first)
    return results.sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));
  }, [activeInvestments, currentAllocations, targetAllocations, totalValue]);

  // Check if allocations sum to 100%
  const totalTargetPercent = useMemo(() => {
    return Object.values(editMode ? tempAllocations : targetAllocations).reduce<number>((sum, p) => sum + ((p as number) || 0), 0);
  }, [targetAllocations, tempAllocations, editMode]);

  const hasTargetAllocations = Object.keys(targetAllocations).length > 0 && totalTargetPercent > 0;

  const handleStartEdit = () => {
    // Initialize temp allocations with current targets or current percentages
    const initial: Record<string, number> = {};
    activeInvestments.forEach(inv => {
      initial[inv.id] = targetAllocations[inv.id] ?? Math.round(currentAllocations[inv.id]?.percent || 0);
    });
    setTempAllocations(initial);
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setTempAllocations({});
    setEditMode(false);
  };

  const handleSave = () => {
    setTargetAllocations(tempAllocations);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tempAllocations));
    setEditMode(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    setTargetAllocations({});
    setTempAllocations({});
    localStorage.removeItem(STORAGE_KEY);
    setEditMode(false);
  };

  const handlePercentChange = (investmentId: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setTempAllocations(prev => ({
      ...prev,
      [investmentId]: Math.max(0, Math.min(100, numValue)),
    }));
  };

  const distributeEvenly = () => {
    const evenPercent = Math.floor(100 / activeInvestments.length * 100) / 100;
    const newAllocations: Record<string, number> = {};
    activeInvestments.forEach((inv, index) => {
      // Give the remainder to the last item
      if (index === activeInvestments.length - 1) {
        const sum = Object.values(newAllocations).reduce((a, b) => a + b, 0);
        newAllocations[inv.id] = Math.round((100 - sum) * 100) / 100;
      } else {
        newAllocations[inv.id] = evenPercent;
      }
    });
    setTempAllocations(newAllocations);
  };

  const formatCurrency = (value: number) => {
    if (hideAmounts) return '***';
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatPercent = (value: number) => {
    if (hideAmounts) return '***';
    return `${value.toFixed(1)}%`;
  };

  if (activeInvestments.length === 0) {
    return null;
  }

  return (
    <div className="bg-[#111] border border-gray-800 rounded-xl overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-800/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Scale className="w-5 h-5 text-blue-500" />
          </div>
          <div className="text-left">
            <h3 className="font-medium text-white">Ribilanciamento Portafoglio</h3>
            <p className="text-sm text-gray-400">
              {hasTargetAllocations
                ? `${activeInvestments.length} asset con allocazione target`
                : 'Imposta la tua allocazione ideale'}
            </p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {expanded && (
        <div className="border-t border-gray-800">
          {/* Actions Bar */}
          <div className="p-4 border-b border-gray-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!editMode ? (
                <>
                  <button
                    onClick={handleStartEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 hover:bg-blue-400 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {hasTargetAllocations ? 'Modifica' : 'Imposta Allocazione'}
                  </button>
                  {hasTargetAllocations && (
                    <button
                      onClick={handleReset}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 text-sm font-medium rounded-lg transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={handleSave}
                    disabled={Math.abs(totalTargetPercent - 100) > 0.1}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-gray-700 disabled:text-gray-500 text-black disabled:cursor-not-allowed text-sm font-medium rounded-lg transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Salva
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    onClick={distributeEvenly}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 text-sm font-medium rounded-lg transition-colors"
                  >
                    Distribuisci Equamente
                  </button>
                </>
              )}
            </div>

            {/* Total percentage indicator */}
            {editMode && (
              <div className={`flex items-center gap-2 text-sm ${
                Math.abs(totalTargetPercent - 100) <= 0.1 ? 'text-emerald-400' : 'text-amber-400'
              }`}>
                {Math.abs(totalTargetPercent - 100) <= 0.1 ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                Totale: {totalTargetPercent.toFixed(1)}%
                {Math.abs(totalTargetPercent - 100) > 0.1 && (
                  <span className="text-gray-500">(deve essere 100%)</span>
                )}
              </div>
            )}

            {saved && (
              <div className="flex items-center gap-1.5 text-sm text-emerald-400">
                <Check className="w-4 h-4" />
                Salvato
              </div>
            )}
          </div>

          {/* Allocations Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#0a0a0a]">
                <tr>
                  <th className="px-4 py-3 text-left text-gray-400 font-medium">Asset</th>
                  <th className="px-4 py-3 text-right text-gray-400 font-medium">Valore Attuale</th>
                  <th className="px-4 py-3 text-right text-gray-400 font-medium">% Attuale</th>
                  <th className="px-4 py-3 text-right text-gray-400 font-medium">% Target</th>
                  {hasTargetAllocations && !editMode && (
                    <>
                      <th className="px-4 py-3 text-right text-gray-400 font-medium">Differenza</th>
                      <th className="px-4 py-3 text-center text-gray-400 font-medium">Azione</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {(editMode ? activeInvestments : recommendations.map(r => r.investment)).map((inv) => {
                  const rec = recommendations.find(r => r.investment.id === inv.id);
                  const current = currentAllocations[inv.id] || { percent: 0, value: 0 };

                  return (
                    <tr key={inv.id} className="border-t border-gray-800 hover:bg-gray-800/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{getCategoryIcon(inv.category)}</span>
                          <div>
                            <p className="text-white font-medium">{inv.asset_name}</p>
                            <p className="text-xs text-gray-500">{inv.isin_ticker}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-white">
                        {formatCurrency(current.value)}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-400">
                        {formatPercent(current.percent)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {editMode ? (
                          <input
                            type="number"
                            value={tempAllocations[inv.id] || ''}
                            onChange={(e) => handlePercentChange(inv.id, e.target.value)}
                            step="0.1"
                            min="0"
                            max="100"
                            className="w-20 px-2 py-1 bg-[#1a1a1a] border border-gray-700 rounded text-white text-right focus:outline-none focus:border-blue-500"
                            placeholder="0"
                          />
                        ) : (
                          <span className="text-blue-400 font-medium">
                            {rec ? formatPercent(rec.targetPercent) : '-'}
                          </span>
                        )}
                      </td>
                      {hasTargetAllocations && !editMode && rec && (
                        <>
                          <td className="px-4 py-3 text-right">
                            <div className={`font-medium ${
                              rec.action === 'buy' ? 'text-emerald-400' :
                              rec.action === 'sell' ? 'text-red-400' : 'text-gray-500'
                            }`}>
                              {rec.action !== 'hold' && (rec.difference > 0 ? '+' : '')}
                              {formatCurrency(rec.difference)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {rec.differencePercent > 0 ? '+' : ''}
                              {hideAmounts ? '***' : `${rec.differencePercent.toFixed(1)}%`}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {rec.action === 'buy' && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-medium rounded-full">
                                <TrendingUp className="w-3 h-3" />
                                Compra
                              </span>
                            )}
                            {rec.action === 'sell' && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-500/10 text-red-400 text-xs font-medium rounded-full">
                                <TrendingDown className="w-3 h-3" />
                                Vendi
                              </span>
                            )}
                            {rec.action === 'hold' && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-500/10 text-gray-400 text-xs font-medium rounded-full">
                                <Check className="w-3 h-3" />
                                OK
                              </span>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary */}
          {hasTargetAllocations && !editMode && (
            <div className="p-4 border-t border-gray-800 bg-[#0a0a0a]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="text-center p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                  <p className="text-xs text-emerald-400/80 mb-1">Da Comprare</p>
                  <p className="text-lg font-semibold text-emerald-400">
                    {formatCurrency(recommendations.filter(r => r.action === 'buy').reduce((sum, r) => sum + r.difference, 0))}
                  </p>
                </div>
                <div className="text-center p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-xs text-red-400/80 mb-1">Da Vendere</p>
                  <p className="text-lg font-semibold text-red-400">
                    {formatCurrency(Math.abs(recommendations.filter(r => r.action === 'sell').reduce((sum, r) => sum + r.difference, 0)))}
                  </p>
                </div>
                <div className="text-center p-3 bg-gray-500/10 border border-gray-500/30 rounded-lg">
                  <p className="text-xs text-gray-400/80 mb-1">Asset Bilanciati</p>
                  <p className="text-lg font-semibold text-gray-400">
                    {recommendations.filter(r => r.action === 'hold').length} / {activeInvestments.length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Help text when no allocations set */}
          {!hasTargetAllocations && !editMode && (
            <div className="p-6 text-center">
              <Scale className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 mb-2">
                Imposta la tua allocazione target per vedere i suggerimenti di ribilanciamento.
              </p>
              <p className="text-xs text-gray-500">
                Clicca "Imposta Allocazione" per iniziare.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

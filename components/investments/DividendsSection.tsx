import React, { useState, useMemo } from 'react';
import { Coins, Calendar, TrendingUp, ChevronDown, Filter, Upload } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { Investment, InvestmentDividend } from '../../types/investment';
import { getCategoryIcon } from '../../types/investment';

interface DividendsSectionProps {
  investments: (Investment & { dividends?: InvestmentDividend[] })[];
  onOpenDividendModal: (investment: Investment & { dividends?: InvestmentDividend[] }) => void;
  onImportDividends?: () => void;
  hideAmounts: boolean;
}

export const DividendsSection: React.FC<DividendsSectionProps> = ({
  investments,
  onOpenDividendModal,
  onImportDividends,
  hideAmounts,
}) => {
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [expanded, setExpanded] = useState(true);

  // Get all dividends from all investments
  const allDividends = useMemo(() => {
    const dividends: (InvestmentDividend & { investment: Investment })[] = [];
    investments.forEach(inv => {
      (inv.dividends || []).forEach(div => {
        dividends.push({ ...div, investment: inv });
      });
    });
    return dividends.sort((a, b) =>
      new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()
    );
  }, [investments]);

  // Get available years
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    allDividends.forEach(div => {
      years.add(new Date(div.payment_date).getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [allDividends]);

  // Filter dividends by year
  const filteredDividends = useMemo(() => {
    if (selectedYear === 'all') return allDividends;
    return allDividends.filter(div =>
      new Date(div.payment_date).getFullYear() === selectedYear
    );
  }, [allDividends, selectedYear]);

  // Calculate totals
  const totals = useMemo(() => {
    return filteredDividends.reduce((acc, div) => ({
      gross: acc.gross + div.gross_amount,
      tax: acc.tax + div.tax_withheld,
      net: acc.net + div.net_amount,
    }), { gross: 0, tax: 0, net: 0 });
  }, [filteredDividends]);

  // Chart data - monthly dividends
  const chartData = useMemo(() => {
    const monthlyData: Record<string, { month: string; lordo: number; netto: number; ritenute: number }> = {};

    const targetYear = selectedYear === 'all' ? new Date().getFullYear() : selectedYear;

    // Initialize all months
    const months = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    months.forEach((month, index) => {
      const key = `${targetYear}-${String(index + 1).padStart(2, '0')}`;
      monthlyData[key] = { month, lordo: 0, netto: 0, ritenute: 0 };
    });

    // Fill in dividend data
    const dividendsToChart = selectedYear === 'all'
      ? allDividends.filter(div => new Date(div.payment_date).getFullYear() === targetYear)
      : filteredDividends;

    dividendsToChart.forEach(div => {
      const date = new Date(div.payment_date);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyData[key]) {
        monthlyData[key].lordo += div.gross_amount;
        monthlyData[key].netto += div.net_amount;
        monthlyData[key].ritenute += div.tax_withheld;
      }
    });

    return Object.values(monthlyData);
  }, [allDividends, filteredDividends, selectedYear]);

  // Yearly comparison data
  const yearlyData = useMemo(() => {
    const yearly: Record<number, { year: number; lordo: number; netto: number; ritenute: number }> = {};

    allDividends.forEach(div => {
      const year = new Date(div.payment_date).getFullYear();
      if (!yearly[year]) {
        yearly[year] = { year, lordo: 0, netto: 0, ritenute: 0 };
      }
      yearly[year].lordo += div.gross_amount;
      yearly[year].netto += div.net_amount;
      yearly[year].ritenute += div.tax_withheld;
    });

    return Object.values(yearly).sort((a, b) => a.year - b.year);
  }, [allDividends]);

  const formatCurrency = (value: number) => {
    if (hideAmounts) return '***';
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="bg-[#111] border border-gray-800 rounded-xl overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-800/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 rounded-lg">
            <Coins className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="text-left">
            <h3 className="font-medium text-white">Dividendi Ricevuti</h3>
            <p className="text-sm text-gray-400">
              {allDividends.length === 0
                ? 'Nessun dividendo registrato'
                : `${filteredDividends.length} pagament${filteredDividends.length === 1 ? 'o' : 'i'}${selectedYear !== 'all' ? ` nel ${selectedYear}` : ''}`
              }
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {allDividends.length > 0 && (
            <div className="text-right">
              <p className="text-lg font-semibold text-emerald-400">{formatCurrency(totals.net)}</p>
              <p className="text-xs text-gray-500">netto</p>
            </div>
          )}
          <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-800">
          {allDividends.length === 0 ? (
            /* Empty state with import button */
            <div className="p-8 text-center">
              <Coins className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 mb-4">
                Nessun dividendo registrato. Importa i tuoi dividendi da un file CSV.
              </p>
              {onImportDividends && (
                <button
                  onClick={onImportDividends}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Importa Dividendi da CSV
                </button>
              )}
            </div>
          ) : (
          <>
          {/* Filters and Stats */}
          <div className="p-4 border-b border-gray-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {/* Year Filter and Import */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-gray-500" />
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
                    className="px-3 py-1.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="all">Tutti gli anni</option>
                    {availableYears.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
                {onImportDividends && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onImportDividends();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Importa CSV
                  </button>
                )}
              </div>

              {/* Stats */}
              <div className="flex gap-6 text-sm">
                <div>
                  <span className="text-gray-500">Lordo: </span>
                  <span className="text-white font-medium">{formatCurrency(totals.gross)}</span>
                </div>
                <div>
                  <span className="text-gray-500">Ritenute: </span>
                  <span className="text-red-400 font-medium">-{formatCurrency(totals.tax)}</span>
                </div>
                <div>
                  <span className="text-gray-500">Netto: </span>
                  <span className="text-emerald-400 font-medium">{formatCurrency(totals.net)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="p-4 border-b border-gray-800">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Monthly Chart */}
              <div>
                <h4 className="text-sm font-medium text-gray-400 mb-3">
                  Andamento Mensile {selectedYear === 'all' ? new Date().getFullYear() : selectedYear}
                </h4>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: '#888', fontSize: 11 }}
                        axisLine={{ stroke: '#333' }}
                      />
                      <YAxis
                        tick={{ fill: '#888', fontSize: 11 }}
                        axisLine={{ stroke: '#333' }}
                        tickFormatter={(value) => hideAmounts ? '***' : `€${value}`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1a1a1a',
                          border: '1px solid #333',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number, name: string) => [
                          hideAmounts ? '***' : formatCurrency(value),
                          name === 'netto' ? 'Netto' : name === 'lordo' ? 'Lordo' : 'Ritenute'
                        ]}
                      />
                      <Bar dataKey="netto" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Yearly Comparison Chart */}
              {yearlyData.length > 1 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-400 mb-3">Confronto Annuale</h4>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={yearlyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis
                          dataKey="year"
                          tick={{ fill: '#888', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                        />
                        <YAxis
                          tick={{ fill: '#888', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                          tickFormatter={(value) => hideAmounts ? '***' : `€${value}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1a1a1a',
                            border: '1px solid #333',
                            borderRadius: '8px',
                          }}
                          formatter={(value: number, name: string) => [
                            hideAmounts ? '***' : formatCurrency(value),
                            name === 'netto' ? 'Netto' : name === 'lordo' ? 'Lordo' : 'Ritenute'
                          ]}
                        />
                        <Legend
                          formatter={(value) => value === 'netto' ? 'Netto' : value === 'lordo' ? 'Lordo' : 'Ritenute'}
                        />
                        <Bar dataKey="lordo" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="netto" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dividends List */}
          <div className="max-h-80 overflow-y-auto">
            {filteredDividends.map((dividend) => (
              <div
                key={dividend.id}
                onClick={() => onOpenDividendModal(dividend.investment as Investment & { dividends?: InvestmentDividend[] })}
                className="flex items-center justify-between p-4 border-b border-gray-800 last:border-b-0 hover:bg-gray-800/30 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{getCategoryIcon(dividend.investment.category)}</span>
                  <div>
                    <p className="text-white font-medium">{dividend.investment.asset_name}</p>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Calendar className="w-3 h-3" />
                      {formatDate(dividend.payment_date)}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-emerald-400 font-medium">{formatCurrency(dividend.net_amount)}</p>
                  <p className="text-xs text-gray-500">
                    {formatCurrency(dividend.gross_amount)} - {formatCurrency(dividend.tax_withheld)}
                  </p>
                </div>
              </div>
            ))}
          </div>
          </>
          )}
        </div>
      )}
    </div>
  );
};

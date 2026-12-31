
import React, { useState, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { NetWorthEntry } from '../../hooks/useNetWorthHistory';

interface NetWorthChartProps {
  currentNetWorth: number;
  history: NetWorthEntry[];
}

type ViewMode = 'daily' | 'monthly';
type TimeRange = '1' | '3' | '6' | 'all';

export const NetWorthChart: React.FC<NetWorthChartProps> = ({ currentNetWorth, history }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [timeRange, setTimeRange] = useState<TimeRange>('1');

  // Generate chart data based on history and view mode
  const chartData = useMemo(() => {
    const now = new Date();
    const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

    // Determine start date based on timeRange
    let startDate: Date;
    if (timeRange === 'all' && history.length > 0) {
      // Find earliest date in history
      const earliest = history.reduce((min, entry) =>
        entry.date < min ? entry.date : min, history[0].date);
      startDate = new Date(earliest);
    } else {
      const monthsCount = timeRange === 'all' ? 6 : parseInt(timeRange);
      if (viewMode === 'daily') {
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - monthsCount * 30);
      } else {
        startDate = new Date(now.getFullYear(), now.getMonth() - monthsCount + 1, 1);
      }
    }

    if (viewMode === 'daily') {
      // Daily view - show days from startDate to now
      const data: { label: string; fullDate: string; netWorth: number | null; date: string }[] = [];
      const current = new Date(startDate);

      while (current <= now) {
        const dateStr = `${current.getFullYear()}-${(current.getMonth() + 1).toString().padStart(2, '0')}-${current.getDate().toString().padStart(2, '0')}`;

        // Find if we have data for this date
        const historyEntry = history.find(h => h.date === dateStr);

        data.push({
          label: current.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }),
          fullDate: current.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' }),
          netWorth: historyEntry ? historyEntry.total_value : null,
          date: dateStr,
        });

        current.setDate(current.getDate() + 1);
      }

      // Fill gaps with last known value
      let lastKnownValue: number | null = null;
      const filledData = data.map(d => {
        if (d.netWorth !== null) {
          lastKnownValue = d.netWorth;
          return d;
        }
        return { ...d, netWorth: lastKnownValue };
      });

      // Filter out leading nulls
      const firstValidIndex = filledData.findIndex(d => d.netWorth !== null);
      if (firstValidIndex === -1) return [];
      return filledData.slice(firstValidIndex);
    } else {
      // Monthly view - aggregate by month
      const data: { label: string; fullDate: string; netWorth: number | null; year: number; month: number }[] = [];
      const current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);

      while (current <= now) {
        const year = current.getFullYear();
        const month = current.getMonth();

        // Find the last entry of this month in history
        const monthEntries = history.filter(h => {
          const hDate = new Date(h.date);
          return hDate.getFullYear() === year && hDate.getMonth() === month;
        });

        // Get the last (most recent) entry of the month
        const lastEntry = monthEntries.length > 0
          ? monthEntries.reduce((latest, entry) =>
              new Date(entry.date) > new Date(latest.date) ? entry : latest
            )
          : null;

        data.push({
          label: `${monthNames[month]} ${year.toString().slice(-2)}`,
          fullDate: `${monthNames[month]} ${year}`,
          netWorth: lastEntry ? lastEntry.total_value : null,
          year,
          month,
        });

        current.setMonth(current.getMonth() + 1);
      }

      // Fill gaps with last known value
      let lastKnownValue: number | null = null;
      const filledData = data.map(d => {
        if (d.netWorth !== null) {
          lastKnownValue = d.netWorth;
          return d;
        }
        return { ...d, netWorth: lastKnownValue };
      });

      // Filter out leading nulls
      const firstValidIndex = filledData.findIndex(d => d.netWorth !== null);
      if (firstValidIndex === -1) return [];
      return filledData.slice(firstValidIndex);
    }
  }, [history, viewMode, timeRange]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length && payload[0].payload) {
      const value = payload[0].value;
      if (value === null) return null;
      return (
        <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-lg shadow-2xl">
          <p className="text-[10px] uppercase font-bold text-zinc-500 mb-1">
            {payload[0].payload.fullDate}
          </p>
          <p className="text-sm font-bold text-white">
            €{value.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </p>
        </div>
      );
    }
    return null;
  };

  // Empty state - no history at all
  if (history.length === 0 && currentNetWorth === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600">
        <p className="text-sm font-medium mb-2">Nessun dato disponibile</p>
        <p className="text-xs text-zinc-700 text-center">
          Aggiungi delle banche o altri asset per visualizzare l'andamento del patrimonio
        </p>
      </div>
    );
  }

  // Only today's data - show summary with controls
  if (chartData.length <= 1) {
    return (
      <div className="w-full h-full flex flex-col">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {/* View Mode Toggle */}
          <div className="flex rounded-lg overflow-hidden border border-zinc-700">
            <button
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                viewMode === 'daily'
                  ? 'bg-emerald-500 text-black'
                  : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Giornaliero
            </button>
            <button
              onClick={() => setViewMode('monthly')}
              className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                viewMode === 'monthly'
                  ? 'bg-emerald-500 text-black'
                  : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Mensile
            </button>
          </div>

          {/* Time Range Toggle */}
          <div className="flex rounded-lg overflow-hidden border border-zinc-700">
            {(['1', '3', '6'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                  timeRange === range
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {range}M
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center">
          <p className="text-zinc-500 text-xs uppercase tracking-wider mb-2">Patrimonio Attuale</p>
          <p className="text-4xl font-bold text-emerald-400">
            €{currentNetWorth.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-zinc-600 text-xs mt-4 text-center max-w-xs">
            Il grafico dell'andamento sarà disponibile con più dati storici
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {/* View Mode Toggle */}
        <div className="flex rounded-lg overflow-hidden border border-zinc-700">
          <button
            onClick={() => setViewMode('daily')}
            className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
              viewMode === 'daily'
                ? 'bg-emerald-500 text-black'
                : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Giornaliero
          </button>
          <button
            onClick={() => setViewMode('monthly')}
            className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
              viewMode === 'monthly'
                ? 'bg-emerald-500 text-black'
                : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Mensile
          </button>
        </div>

        {/* Time Range Toggle */}
        <div className="flex rounded-lg overflow-hidden border border-zinc-700">
          {(['1', '3', '6', 'all'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                timeRange === range
                  ? 'bg-emerald-500 text-black'
                  : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {range === 'all' ? 'Tutto' : `${range}M`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorWorth" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f1f1f" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{fill: '#525252', fontSize: 10, fontWeight: 'bold'}}
              dy={10}
              interval="preserveStartEnd"
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{fill: '#525252', fontSize: 10}}
              tickFormatter={(value) => {
                if (value === null) return '';
                return `€${(value / 1000).toFixed(0)}k`;
              }}
              domain={['auto', 'auto']}
            />
            <Tooltip content={<CustomTooltip />} cursor={false} />
            <Area
              type="monotone"
              dataKey="netWorth"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorWorth)"
              animationDuration={1500}
              connectNulls
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

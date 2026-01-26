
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

interface NetWorthChartProps {
  currentNetWorth: number;
}

export const NetWorthChart: React.FC<NetWorthChartProps> = ({ currentNetWorth }) => {
  const [filter, setFilter] = useState("Quest'anno");

  // Generate chart data based on current net worth
  // For now, show current month and simulate some history
  // TODO: Replace with real data from net_worth_history table
  const chartData = useMemo(() => {
    const months = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    // If no net worth data, show empty state
    if (currentNetWorth === 0) {
      return [];
    }

    // Generate data points up to current month
    // For the current implementation, we show current value for the current month
    // Historical data will come from the database when implemented
    const data = [];
    for (let i = 0; i <= currentMonth; i++) {
      data.push({
        month: months[i],
        year: currentYear,
        netWorth: i === currentMonth ? currentNetWorth : 0, // Only current month has real data
        hasData: i === currentMonth,
      });
    }

    // Filter out months without real data for cleaner chart
    return data.filter(d => d.hasData);
  }, [currentNetWorth]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const currentYear = new Date().getFullYear();
      return (
        <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-lg shadow-2xl">
          <p className="text-[10px] uppercase font-bold text-zinc-500 mb-1">{label} {currentYear}</p>
          <p className="text-sm font-bold text-white">€{payload[0].value.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
        </div>
      );
    }
    return null;
  };

  // Empty state
  if (chartData.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600">
        <p className="text-sm font-medium mb-2">Nessun dato disponibile</p>
        <p className="text-xs text-zinc-700 text-center">
          Aggiungi delle banche o altri asset per visualizzare l'andamento del patrimonio
        </p>
      </div>
    );
  }

  // Single data point - show as summary instead of chart
  if (chartData.length === 1) {
    return (
      <div className="w-full h-full flex flex-col">
        <div className="flex items-center space-x-2 mb-4">
          {["Quest'anno", '2 Anni', '5 Anni', '10 Anni', 'Confronto'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded transition-all ${
                filter === f ? 'bg-emerald-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {f}
            </button>
          ))}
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
      <div className="flex items-center space-x-2 mb-4">
        {["Quest'anno", '2 Anni', '5 Anni', '10 Anni', 'Confronto'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded transition-all ${
              filter === f ? 'bg-emerald-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="w-full" style={{ height: 220 }}>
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
              dataKey="month"
              axisLine={false}
              tickLine={false}
              tick={{fill: '#525252', fontSize: 10, fontWeight: 'bold'}}
              dy={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{fill: '#525252', fontSize: 10}}
              tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="netWorth"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorWorth)"
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

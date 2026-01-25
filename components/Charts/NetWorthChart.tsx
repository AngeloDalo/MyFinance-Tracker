
import React, { useState } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { MOCK_CHART_DATA } from '../../constants';

export const NetWorthChart: React.FC = () => {
  const [filter, setFilter] = useState('1Y');

  // Logic to simulate comparison between months of different years could be added here
  
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-lg shadow-2xl">
          <p className="text-[10px] uppercase font-bold text-zinc-500 mb-1">{label} 2024</p>
          <p className="text-sm font-bold text-white">€{payload[0].value.toLocaleString('it-IT')}</p>
          <p className="text-[10px] text-emerald-400 mt-1 flex items-center">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5"></span>
            +1.2% rispetto al mese precedente
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center space-x-2 mb-4">
        {['Quest\'anno', '2 Anni', '5 Anni', '10 Anni', 'Confronto'].map((f) => (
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
      <div className="flex-1 w-full min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={MOCK_CHART_DATA}>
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
              tickFormatter={(value) => `€${(value / 1000)}k`}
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

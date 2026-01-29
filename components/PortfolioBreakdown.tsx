
import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { FinancialAsset } from '../types';

interface PortfolioBreakdownProps {
  assets: FinancialAsset[];
}

export const PortfolioBreakdown: React.FC<PortfolioBreakdownProps> = ({ assets }) => {
  // Aggregate data by category
  const distribution = assets.reduce((acc: any, asset) => {
    if (asset.value <= 0) return acc; // Skip loans and zero-value assets
    const cat = asset.category || asset.type || 'Altro';
    if (!acc[cat]) acc[cat] = 0;
    acc[cat] += asset.value;
    return acc;
  }, {});

  const data = Object.keys(distribution).map(key => ({
    name: key,
    value: distribution[key]
  }));

  const COLORS = [
    '#10b981', // emerald
    '#3b82f6', // blue
    '#f59e0b', // amber
    '#8b5cf6', // violet
    '#ec4899', // pink
    '#06b6d4', // cyan
    '#84cc16', // lime
    '#f97316', // orange
    '#6366f1', // indigo
    '#ef4444', // red
    '#14b8a6', // teal
    '#a855f7', // purple
  ];

  if (data.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-zinc-600 italic text-xs text-center">
        Inserisci i tuoi investimenti per vedere la ripartizione
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={70}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
               contentStyle={{backgroundColor: '#0a0a0a', border: '1px solid #27272a', borderRadius: '8px'}}
               itemStyle={{color: '#fff', fontSize: '12px'}}
               formatter={(value: number) => [`€${value.toLocaleString('it-IT', { minimumFractionDigits: 2 })}`, 'Valore']}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 space-y-2">
        {data.map((entry, index) => (
          <div key={entry.name} className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
              <span className="text-[11px] text-zinc-400 font-medium uppercase tracking-wider">{entry.name}</span>
            </div>
            <span className="text-[11px] text-white font-bold">
              {((entry.value / data.reduce((a, b) => a + b.value, 0)) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

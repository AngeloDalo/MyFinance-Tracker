
import React from 'react';
import {
  Home,
  ArrowUpRight,
  ArrowDownLeft,
  Landmark,
  PieChart,
  CreditCard,
  Wallet,
  User,
  LogOut
} from 'lucide-react';
import { Page } from '../types';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activePage: Page;
  onPageChange: (page: Page) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onPageChange }) => {
  const { signOut } = useAuth();

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: Home },
    { id: 'entrate', label: 'Entrate', icon: ArrowUpRight },
    { id: 'uscite', label: 'Uscite', icon: ArrowDownLeft },
    { id: 'banche', label: 'Banche', icon: Landmark },
    { id: 'investimenti', label: 'Investimenti', icon: PieChart },
    { id: 'prestiti', label: 'Prestiti', icon: CreditCard },
    { id: 'altre_attivita', label: 'Altre Attività', icon: Wallet },
  ];

  return (
    <nav className="w-full lg:w-64 border-r border-zinc-800 bg-[#0a0a0a] flex flex-col h-auto lg:h-screen sticky top-0 z-40 overflow-hidden">
      <div className="p-6 hidden lg:block">
        <div className="flex items-center space-x-2 text-white font-bold text-lg mb-8 uppercase tracking-widest italic">
          <div className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center">
            <span className="text-black text-xs">MF</span>
          </div>
          <span>MyFinance</span>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4 px-3">Generale</p>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onPageChange(item.id as Page)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition-all ${
                  isActive 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Icon size={18} />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 space-y-1">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4 px-3">Personale</p>
          <button
            onClick={() => onPageChange('profilo')}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition-all ${
              activePage === 'profilo' 
              ? 'bg-emerald-500/10 text-emerald-400' 
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <User size={18} />
            <span className="text-sm font-medium">Impostazioni</span>
          </button>
        </div>
      </div>

      {/* Mobile Horizontal Menu */}
      <div className="lg:hidden flex overflow-x-auto whitespace-nowrap p-4 border-b border-zinc-800 bg-zinc-950 scrollbar-hide">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onPageChange(item.id as Page)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-full mr-2 ${
                isActive ? 'bg-emerald-500 text-black' : 'text-zinc-400'
              }`}
            >
              <Icon size={16} />
              <span className="text-xs font-bold uppercase tracking-wider">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto p-6 hidden lg:block">
        <button
          onClick={signOut}
          className="flex items-center space-x-3 text-zinc-500 hover:text-red-400 transition-colors px-3 py-2"
        >
          <LogOut size={18} />
          <span className="text-sm font-medium">Esci</span>
        </button>
      </div>
    </nav>
  );
};

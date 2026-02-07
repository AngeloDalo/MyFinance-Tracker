
import React, { useState } from 'react';
import {
  Home,
  ArrowUpRight,
  ArrowDownLeft,
  Landmark,
  PieChart,
  CreditCard,
  Wallet,
  User,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { Page } from '../types';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activePage: Page;
  onPageChange: (page: Page) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onPageChange }) => {
  const { signOut, profile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuItems = [
    { id: 'home', label: 'Dashboard', shortLabel: 'Home', icon: Home },
    { id: 'entrate', label: 'Entrate', shortLabel: 'Entrate', icon: ArrowUpRight },
    { id: 'uscite', label: 'Uscite', shortLabel: 'Uscite', icon: ArrowDownLeft },
    { id: 'banche', label: 'Banche', shortLabel: 'Banche', icon: Landmark },
    { id: 'investimenti', label: 'Investimenti', shortLabel: 'Invest.', icon: PieChart },
    { id: 'prestiti', label: 'Prestiti', shortLabel: 'Prestiti', icon: CreditCard },
    { id: 'altre_attivita', label: 'Altre Attività', shortLabel: 'Altro', icon: Wallet },
  ];

  const handlePageChange = (page: Page) => {
    onPageChange(page);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <nav className="hidden lg:flex w-64 border-r border-zinc-800 bg-[#0a0a0a] flex-col h-screen sticky top-0 z-40">
        <div className="p-6">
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
                  onClick={() => handlePageChange(item.id as Page)}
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
              onClick={() => handlePageChange('profilo')}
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

        <div className="mt-auto p-6">
          <button
            onClick={signOut}
            className="flex items-center space-x-3 text-zinc-500 hover:text-red-400 transition-colors px-3 py-2"
          >
            <LogOut size={18} />
            <span className="text-sm font-medium">Esci</span>
          </button>
        </div>
      </nav>

      {/* Mobile Header Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a] border-b border-zinc-800" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-2 text-white font-bold text-base uppercase tracking-widest italic">
            <div className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center">
              <span className="text-black text-xs">MF</span>
            </div>
            <span>MyFinance</span>
          </div>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-zinc-400 hover:text-white transition-colors"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="absolute top-full left-0 right-0 bg-[#0a0a0a] border-b border-zinc-800 shadow-xl max-h-[70vh] overflow-y-auto">
            <div className="p-4 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handlePageChange(item.id as Page)}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${
                      isActive
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <Icon size={20} />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}

              <div className="border-t border-zinc-800 my-3 pt-3">
                <button
                  onClick={() => handlePageChange('profilo')}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${
                    activePage === 'profilo'
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <User size={20} />
                  <span className="text-sm font-medium">Impostazioni</span>
                </button>
                <button
                  onClick={signOut}
                  className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut size={20} />
                  <span className="text-sm font-medium">Esci</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0a0a0a] border-t border-zinc-800" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="grid grid-cols-5 gap-1 px-2 py-2">
          {menuItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handlePageChange(item.id as Page)}
                className={`flex flex-col items-center justify-center py-2 rounded-lg transition-all ${
                  isActive ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] mt-1 font-medium">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center py-2 rounded-lg text-zinc-500"
          >
            <Menu size={20} />
            <span className="text-[10px] mt-1 font-medium">Menu</span>
          </button>
        </div>
      </div>

      {/* Overlay for mobile menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Spacer for fixed mobile header - accounts for safe area */}
      <div className="lg:hidden" style={{ height: 'calc(3.5rem + env(safe-area-inset-top))' }} />
    </>
  );
};


import React, { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Sun, Moon, Bell, Search, Settings } from 'lucide-react';
import { Page } from '../types';

interface LayoutProps {
  children: ReactNode;
  currentPage: Page;
  onPageChange: (page: Page) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ 
  children, 
  currentPage, 
  onPageChange, 
  darkMode, 
  toggleDarkMode 
}) => {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      {/* Sidebar - Persistent navigation */}
      <Sidebar activePage={currentPage} onPageChange={onPageChange} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className={`h-16 border-b ${darkMode ? 'border-zinc-800 bg-[#0a0a0a]' : 'border-gray-200 bg-white'} flex items-center justify-between px-6 sticky top-0 z-30`}>
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-green-600 bg-clip-text text-transparent">
              MyFinance Tracker
            </h1>
            <div className={`hidden md:flex items-center px-3 py-1.5 rounded-full ${darkMode ? 'bg-zinc-900' : 'bg-gray-100'} border ${darkMode ? 'border-zinc-800' : 'border-gray-200'}`}>
              <Search className="w-4 h-4 text-gray-500 mr-2" />
              <input 
                type="text" 
                placeholder="Cerca transazioni, asset..." 
                className="bg-transparent text-sm focus:outline-none w-48 lg:w-64"
              />
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button 
              onClick={toggleDarkMode}
              className={`p-2 rounded-full transition-colors ${darkMode ? 'hover:bg-zinc-800 text-emerald-400' : 'hover:bg-gray-100 text-zinc-600'}`}
              aria-label="Attiva/Disattiva modalità scura"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button className={`p-2 rounded-full transition-colors ${darkMode ? 'hover:bg-zinc-800' : 'hover:bg-gray-100'}`}>
              <Bell size={20} />
            </button>
            <button 
              onClick={() => onPageChange('profilo')}
              className={`p-2 rounded-full transition-colors ${currentPage === 'profilo' ? (darkMode ? 'bg-zinc-800' : 'bg-gray-100') : (darkMode ? 'hover:bg-zinc-800' : 'hover:bg-gray-100')}`}
            >
              <Settings size={20} />
            </button>
            <div className="h-8 w-8 rounded-full bg-emerald-500 flex items-center justify-center font-bold text-black text-xs cursor-pointer">
              JD
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

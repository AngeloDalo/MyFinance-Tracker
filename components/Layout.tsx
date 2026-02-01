import React, { ReactNode, useState, useRef, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { Sun, Moon, Bell, Search, Settings, LogOut, User } from 'lucide-react';
import { Page } from '../types';
import { useAuth } from '../contexts/AuthContext';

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
  const { user, profile, signOut } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Get user initials for avatar
  const getInitials = () => {
    if (profile?.full_name) {
      const names = profile.full_name.split(' ');
      if (names.length >= 2) {
        return `${names[0][0]}${names[1][0]}`.toUpperCase();
      }
      return names[0].substring(0, 2).toUpperCase();
    }
    if (user?.email) {
      return user.email.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    setShowUserMenu(false);
    await signOut();
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      {/* Sidebar - Persistent navigation (handles its own mobile nav) */}
      <Sidebar activePage={currentPage} onPageChange={onPageChange} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Header - Hidden on mobile (Sidebar handles mobile header) */}
        <header className={`hidden lg:flex h-16 border-b ${darkMode ? 'border-zinc-800 bg-[#0a0a0a]' : 'border-gray-200 bg-white'} items-center justify-between px-6 sticky top-0 z-30`}>
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-green-600 bg-clip-text text-transparent">
              MyFinance Tracker
            </h1>
            <div className={`flex items-center px-3 py-1.5 rounded-full ${darkMode ? 'bg-zinc-900' : 'bg-gray-100'} border ${darkMode ? 'border-zinc-800' : 'border-gray-200'}`}>
              <Search className="w-4 h-4 text-gray-500 mr-2" />
              <input
                type="text"
                placeholder="Cerca transazioni, asset..."
                className="bg-transparent text-sm focus:outline-none w-48 xl:w-64"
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

            {/* User Avatar with Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="h-8 w-8 rounded-full overflow-hidden flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-emerald-400 transition-all"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full bg-emerald-500 flex items-center justify-center font-bold text-black text-xs">
                    {getInitials()}
                  </span>
                )}
              </button>

              {/* Dropdown Menu */}
              {showUserMenu && (
                <div className={`absolute right-0 mt-2 w-64 rounded-xl shadow-lg border ${darkMode ? 'bg-[#111] border-gray-800' : 'bg-white border-gray-200'} overflow-hidden z-50`}>
                  {/* User Info */}
                  <div className={`px-4 py-3 border-b ${darkMode ? 'border-gray-800' : 'border-gray-200'}`}>
                    <p className={`font-medium truncate ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      {profile?.full_name || 'Utente'}
                    </p>
                    <p className="text-sm text-gray-500 truncate">
                      {user?.email}
                    </p>
                  </div>

                  {/* Menu Items */}
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onPageChange('profilo');
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${darkMode ? 'text-gray-300 hover:bg-zinc-800' : 'text-gray-700 hover:bg-gray-100'}`}
                    >
                      <User className="w-4 h-4" />
                      <span>Il mio profilo</span>
                    </button>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Esci</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content - with padding for mobile bottom nav */}
        <main className="flex-1 p-4 lg:p-8 overflow-y-auto pb-24 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
  );
};

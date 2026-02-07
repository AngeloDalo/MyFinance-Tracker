import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';
import { AuthWrapper } from './components/AuthWrapper';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Page } from './types';
import { Loader2 } from 'lucide-react';

// Lazy load pages for better initial load performance
const Banks = lazy(() => import('./pages/Banks').then(m => ({ default: m.Banks })));
const Incomes = lazy(() => import('./pages/Incomes').then(m => ({ default: m.Incomes })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const OtherAssets = lazy(() => import('./pages/OtherAssets').then(m => ({ default: m.OtherAssets })));
const Loans = lazy(() => import('./pages/Loans').then(m => ({ default: m.Loans })));
const Investments = lazy(() => import('./pages/Investments').then(m => ({ default: m.Investments })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));

// Loading fallback for lazy-loaded pages
const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="text-center">
      <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
      <p className="text-gray-400">Caricamento...</p>
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { user, profile, loading, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);

  // Diagnostic: Check localStorage at startup
  useEffect(() => {
    try {
      const priceSheetUrl = localStorage.getItem('priceSheetUrl');
      const authKey = localStorage.getItem('myfinance-auth');
      console.log('[App] Startup diagnostics:');
      console.log('  - priceSheetUrl:', priceSheetUrl ? `${priceSheetUrl.substring(0, 50)}...` : '(not set)');
      console.log('  - myfinance-auth:', authKey ? 'present' : 'not found');
      console.log('  - localStorage available:', typeof localStorage !== 'undefined');

      // Test localStorage functionality
      const testKey = '__localStorage_test__';
      localStorage.setItem(testKey, 'test');
      const testValue = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      console.log('  - localStorage write/read test:', testValue === 'test' ? 'OK' : 'FAILED');
    } catch (e) {
      console.error('[App] localStorage error:', e);
    }
  }, []);

  // Inactivity timeout - logout after 20 minutes (or user preference)
  useInactivityTimeout({
    enabled: !!user,
    onTimeout: async () => {
      setShowTimeoutWarning(true);
      // Give user 5 seconds to see the message before logging out
      setTimeout(async () => {
        await signOut();
        setShowTimeoutWarning(false);
      }, 3000);
    },
  });

  // Sync dark mode with user profile preference
  useEffect(() => {
    if (profile?.theme) {
      setDarkMode(profile.theme === 'dark');
    }
  }, [profile?.theme]);

  // Sync dark mode class for Tailwind support
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show login/register
  if (!user) {
    return <AuthWrapper />;
  }

  // Timeout warning overlay
  if (showTimeoutWarning) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="bg-[#111] border border-gray-800 rounded-xl p-8 text-center max-w-md mx-4">
          <h2 className="text-xl font-bold text-white mb-2">Sessione scaduta</h2>
          <p className="text-gray-400">
            Per motivi di sicurezza, la tua sessione è stata chiusa dopo un periodo di inattività.
          </p>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    // Dashboard is not lazy-loaded for fastest initial render
    if (currentPage === 'home') {
      return <Dashboard setCurrentPage={setCurrentPage} />;
    }

    // All other pages are lazy-loaded
    const LazyPage = () => {
      switch (currentPage) {
        case 'banche':
          return <Banks />;
        case 'entrate':
          return <Incomes />;
        case 'uscite':
          return <Expenses />;
        case 'altre_attivita':
          return <OtherAssets />;
        case 'investimenti':
          return <Investments />;
        case 'prestiti':
          return <Loans />;
        case 'profilo':
          return <Settings />;
        default:
          return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-400">
              <h2 className="text-2xl font-bold text-white mb-2">Pagina in Sviluppo</h2>
              <p>La sezione {currentPage.replace('_', ' ')} sarà disponibile a breve.</p>
              <button
                onClick={() => setCurrentPage('home')}
                className="mt-6 px-4 py-2 bg-emerald-500 text-black font-semibold rounded-md hover:bg-emerald-400 transition-colors"
              >
                Torna alla Dashboard
              </button>
            </div>
          );
      }
    };

    return (
      <Suspense fallback={<PageLoader />}>
        <LazyPage />
      </Suspense>
    );
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${darkMode ? 'bg-[#0a0a0a] text-gray-300' : 'bg-gray-50 text-gray-800'}`}>
      <Layout
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        darkMode={darkMode}
        toggleDarkMode={() => setDarkMode(!darkMode)}
      >
        {renderPage()}
      </Layout>
    </div>
  );
};

const App: React.FC = () => {
  return <AppContent />;
};

export default App;

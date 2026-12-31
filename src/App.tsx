import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useProfile } from './contexts/ProfileContext';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Page } from './types';
import { Loader2 } from 'lucide-react';

const Banks = lazy(() => import('./pages/Banks').then(m => ({ default: m.Banks })));
const Incomes = lazy(() => import('./pages/Incomes').then(m => ({ default: m.Incomes })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const OtherAssets = lazy(() => import('./pages/OtherAssets').then(m => ({ default: m.OtherAssets })));
const Loans = lazy(() => import('./pages/Loans').then(m => ({ default: m.Loans })));
const Investments = lazy(() => import('./pages/Investments').then(m => ({ default: m.Investments })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="text-center">
      <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
      <p className="text-gray-400">Caricamento...</p>
    </div>
  </div>
);

const App: React.FC = () => {
  const { theme, updateProfile } = useProfile();
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const darkMode = theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Dashboard setCurrentPage={setCurrentPage} />;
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
    }
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${darkMode ? 'bg-[#0a0a0a] text-gray-300' : 'bg-gray-50 text-gray-800'}`}>
      <Layout
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        darkMode={darkMode}
        toggleDarkMode={() => void updateProfile({ theme: darkMode ? 'light' : 'dark' })}
      >
        <Suspense fallback={<PageLoader />}>{renderPage()}</Suspense>
      </Layout>
    </div>
  );
};

export default App;


import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Page } from './types';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Sync dark mode class for Tailwind support
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Dashboard setCurrentPage={setCurrentPage} />;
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

export default App;

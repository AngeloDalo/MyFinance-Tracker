import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './index.css';
import { ProfileProvider } from './contexts/ProfileContext';
import { loadSettings } from './lib/settings';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root')!);

loadSettings()
  .catch((error) => console.error('Impostazioni non caricate:', error))
  .finally(() => {
    root.render(
      <React.StrictMode>
        <ProfileProvider>
          <App />
        </ProfileProvider>
      </React.StrictMode>,
    );
  });

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './index.css';
import { Startup } from './components/Startup';
import { ProfileProvider } from './contexts/ProfileContext';
import { onRestart } from './lib/restart';
import { loadSettings } from './lib/settings';
import App from './App';

const Root: React.FC = () => {
  const [run, setRun] = React.useState(0);
  React.useEffect(() => onRestart(async () => {
    await loadSettings();
    setRun((n) => n + 1);
  }), []);
  return (
    <ProfileProvider key={run}>
      <App />
    </ProfileProvider>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <Startup>
    <Root />
  </Startup>,
);

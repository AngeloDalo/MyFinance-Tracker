import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import wasmBase64 from 'virtual:sqlite-wasm';
import icon from '../assets/icon.png?inline';
import type { Desktop } from '../data/desktop';
import { Store } from '../data/store';
import { createSystem } from '../data/system';
import { connectApi, errorMessage } from '../lib/api';
import { loadSettings } from '../lib/settings';

const DATA_DIR = '~/MyFinance';

type Step =
  | { name: 'loading' }
  | { name: 'install'; state: 'available' | 'installed' | 'unavailable' }
  | { name: 'permission'; denied: boolean }
  | { name: 'error'; message: string }
  | { name: 'ready' };

const decode = (base64: string): ArrayBuffer => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer;

/** Apre l'archivio sul computer prima di mostrare l'app, guidando installazione e permesso. */
export const Startup: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [step, setStep] = useState<Step>({ name: 'loading' });
  const [desktop, setDesktop] = useState<Desktop | null>(null);

  const openArchive = useCallback(async (api: Desktop) => {
    setStep({ name: 'loading' });
    try {
      const sql = await initSqlJs({ wasmBinary: decode(wasmBase64) });
      const store = await Store.open(sql, api.fs!, DATA_DIR);
      await store.dailyBackup().catch((error) => console.error('Backup automatico non riuscito:', error));
      connectApi(store, createSystem(api, store));
      await loadSettings();
      setStep({ name: 'ready' });
    } catch (error) {
      setStep({ name: 'error', message: errorMessage(error) });
    }
  }, []);

  const start = useCallback(async () => {
    setStep({ name: 'loading' });
    try {
      const api = (await window.claude?.use('desktop')) ?? null;
      setDesktop(api);
      if (!api?.fs) {
        setStep({ name: 'install', state: (await api?.install.state()) ?? 'unavailable' });
        return;
      }
      api.app.dock.setIcon(icon).catch(console.error);
      await api.window
        .setOptions({ width: 1440, height: 900, minWidth: 800, minHeight: 600, backgroundColor: '#0a0a0a' })
        .catch(console.error);
      const permission = await api.permissions.state('full-access');
      if (permission === 'granted') await openArchive(api);
      else setStep({ name: 'permission', denied: permission === 'denied' });
    } catch (error) {
      setStep({ name: 'error', message: errorMessage(error) });
    }
  }, [openArchive]);

  useEffect(() => {
    void start();
  }, [start]);

  const grant = async () => {
    if (!desktop) return;
    try {
      if (step.name === 'permission' && step.denied) await desktop.permissions.manage();
      else await desktop.permissions.request(['full-access']);
      const state = await desktop.permissions.state('full-access');
      if (state === 'granted') await openArchive(desktop);
      else if (state === 'unavailable') setStep({ name: 'error', message: 'Claude non consente l\'accesso ai file in questa finestra. Riprova tra poco.' });
      else setStep({ name: 'permission', denied: state === 'denied' });
    } catch (error) {
      setStep({ name: 'error', message: errorMessage(error) });
    }
  };

  const install = async (action: 'request' | 'open') => {
    try {
      if (action === 'open') await desktop?.install.open?.();
      else if ((await desktop?.install.request()) === 'installed') setStep({ name: 'install', state: 'installed' });
    } catch (error) {
      setStep({ name: 'error', message: errorMessage(error) });
    }
  };

  if (step.name === 'ready') return <>{children}</>;

  const button = (label: string, onClick: () => void) => (
    <button
      onClick={onClick}
      className="mt-6 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg transition-colors"
    >
      {label}
    </button>
  );

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-gray-300 flex items-center justify-center p-6">
      <div className="max-w-md text-center">
        <img src={icon} alt="" className="w-20 h-20 rounded-2xl mx-auto mb-6" />
        <h1 className="text-2xl font-bold text-white mb-3">MyFinance Tracker</h1>

        {step.name === 'loading' && (
          <p className="flex items-center justify-center gap-2 text-gray-400">
            <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" /> Caricamento...
          </p>
        )}

        {step.name === 'install' && (
          <>
            <p>
              {step.state === 'installed'
                ? 'L\'app è installata su questo computer: aprila da lì per vedere i tuoi dati.'
                : 'I tuoi dati restano in un file sul tuo computer, quindi l\'app funziona solo una volta installata.'}
            </p>
            {step.state === 'available' && button('Installa sul computer', () => void install('request'))}
            {step.state === 'installed' && desktop?.install.open && button('Apri l\'app', () => void install('open'))}
            {step.state === 'unavailable' && (
              <p className="mt-4 text-sm text-gray-400">
                Apri questa pagina nell'app Claude per desktop e scegli "Install as app" dal menu dell'artifact.
              </p>
            )}
          </>
        )}

        {step.name === 'permission' && (
          <>
            <p>
              Per salvare i dati nella cartella MyFinance del tuo utente serve il permesso di accedere ai file.
              {step.denied && ' In precedenza è stato negato: puoi attivarlo dalle autorizzazioni dell\'app.'}
            </p>
            {button(step.denied ? 'Apri autorizzazioni' : 'Consenti e apri i miei dati', () => void grant())}
          </>
        )}

        {step.name === 'error' && (
          <>
            <p className="text-red-400">{step.message}</p>
            <p className="mt-2 text-sm text-gray-400">Le copie automatiche sono nella cartella MyFinance/backup.</p>
            {button('Riprova', () => void start())}
          </>
        )}
      </div>
    </main>
  );
};

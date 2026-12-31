import { app, BrowserWindow, dialog, ipcMain, Menu, net, shell } from 'electron';
import { join } from 'node:path';
import { Store } from './store.ts';
import type { AppInfo } from '../src/types/app.ts';

const DEV_URL = app.isPackaged ? undefined : process.env.MYFINANCE_DEV_URL;
const BACKUP_FILTERS = [{ name: 'Archivio MyFinance', extensions: ['db'] }];

let store: Store;
let window: BrowserWindow | null = null;

/** Funzioni che richiedono il sistema operativo e non solo il database. */
const system = {
  info: (): AppInfo => ({ version: app.getVersion(), dataDir: store.dataDir }),

  async openDataDir(): Promise<void> {
    const error = await shell.openPath(store.dataDir);
    if (error) throw new Error(error);
  },

  /** Restituisce il percorso scelto, o null se l'utente annulla. */
  async exportBackup(): Promise<string | null> {
    const { canceled, filePath } = await dialog.showSaveDialog(window!, {
      title: 'Esporta backup',
      defaultPath: join(app.getPath('documents'), `MyFinance backup ${new Date().toISOString().slice(0, 10)}.db`),
      filters: BACKUP_FILTERS,
    });
    if (canceled || !filePath) return null;
    if (filePath === store.dbPath) throw new Error('Scegli un file diverso da quello in uso');
    store.exportTo(filePath);
    return filePath;
  },

  async restoreBackup(): Promise<boolean> {
    const { canceled, filePaths } = await dialog.showOpenDialog(window!, {
      title: 'Ripristina backup',
      defaultPath: store.backupDir,
      filters: BACKUP_FILTERS,
      properties: ['openFile'],
    });
    if (canceled) return false;
    store.restoreFrom(filePaths[0]);
    return true;
  },

  /** Unica richiesta di rete dell'app: il foglio prezzi configurato dall'utente. */
  async fetchPriceSheet(): Promise<string> {
    const url = store.services.settings.getAll().priceSheetUrl;
    if (!url) throw new Error('Google Sheet non configurato');
    if (!url.startsWith('https://')) throw new Error('L\'indirizzo del foglio deve iniziare con https://');
    const response = await net.fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Il foglio prezzi ha risposto con errore ${response.status}`);
    return response.text();
  },
};

export type SystemApi = typeof system;

const registerApi = () => {
  ipcMain.handle('myfinance', async (_event, domain: string, method: string, args: unknown[]) => {
    try {
      const domains: Record<string, object> = { ...store.services, system };
      const target = Object.hasOwn(domains, domain) ? (domains[domain] as Record<string, unknown>) : undefined;
      if (!target || !Object.hasOwn(target, method)) throw new Error('Operazione sconosciuta');
      const value = await (target[method] as (...a: unknown[]) => unknown).apply(target, args);
      return { ok: true, value };
    } catch (error) {
      console.error(`[${domain}.${method}]`, error);
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
};

const openExternal = (url: string) => {
  if (url.startsWith('https://')) void shell.openExternal(url);
};

const createWindow = () => {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    show: false,
    backgroundColor: '#0a0a0a',
    title: 'MyFinance Tracker',
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Chromium scaricherebbe i dizionari da internet.
      spellcheck: false,
    },
  });
  window.once('ready-to-show', () => window?.show());
  window.on('closed', () => { window = null; });
  // La finestra mostra solo l'app: i link esterni si aprono nel browser predefinito.
  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  // Consentito solo ricaricare la pagina corrente (serve dopo un ripristino).
  window.webContents.on('will-navigate', (event) => {
    if (event.url !== window?.webContents.getURL()) event.preventDefault();
  });

  if (DEV_URL) void window.loadURL(DEV_URL);
  else void window.loadFile(join(import.meta.dirname, '../dist/index.html'));
};

const buildMenu = () =>
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: 'File', submenu: [
        { label: 'Apri cartella dati', click: () => void shell.openPath(store.dataDir) },
        { type: 'separator' },
        { role: 'quit', label: 'Esci' },
      ] },
      { label: 'Modifica', submenu: [
        { role: 'undo', label: 'Annulla' },
        { role: 'redo', label: 'Ripeti' },
        { type: 'separator' },
        { role: 'cut', label: 'Taglia' },
        { role: 'copy', label: 'Copia' },
        { role: 'paste', label: 'Incolla' },
        { role: 'selectAll', label: 'Seleziona tutto' },
      ] },
      { label: 'Visualizza', submenu: [
        { role: 'resetZoom', label: 'Dimensioni reali' },
        { role: 'zoomIn', label: 'Ingrandisci' },
        { role: 'zoomOut', label: 'Riduci' },
        { role: 'togglefullscreen', label: 'Schermo intero' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' as const }]),
      ] },
    ]),
  );

// Due istanze aperte scriverebbero sullo stesso file.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  void app.whenReady().then(() => {
    const dataDir = process.env.MYFINANCE_DATA_DIR ?? join(app.getPath('userData'), 'dati');
    try {
      store = new Store(dataDir);
    } catch (error) {
      dialog.showErrorBox(
        'Impossibile aprire i dati',
        `${error instanceof Error ? error.message : error}\n\nLe copie automatiche sono in:\n${join(dataDir, 'backup')}`,
      );
      app.exit(1);
      return;
    }
    try {
      store.dailyBackup();
    } catch (error) {
      console.error('Backup automatico non riuscito:', error);
    }
    registerApi();
    buildMenu();
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => store?.close());
}

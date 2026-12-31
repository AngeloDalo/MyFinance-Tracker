import type { AppInfo } from '../types/app.ts';
import type { Desktop } from './desktop.ts';
import type { Store } from './store.ts';

export const APP_VERSION = '1.0.0';

/** Funzioni che richiedono il computer e non solo il database. */
export const createSystem = (desktop: Desktop, store: Store) => {
  const fs = desktop.fs!;
  return {
    info: async (): Promise<AppInfo> => ({ version: APP_VERSION, dbPath: await fs.realpath(store.dbPath) }),

    openDataDir: (): Promise<void> => desktop.shell.showItemInFolder(store.dbPath),

    async exportBackup(): Promise<string> {
      const path = await store.exportBackup();
      await desktop.shell.showItemInFolder(path).catch(console.error);
      return fs.realpath(path);
    },

    restoreBackup: (bytes: Uint8Array): Promise<void> => store.restore(bytes),

    async saveTemplate(name: string, content: string): Promise<void> {
      await fs.mkdir(`${store.dir}/modelli`, { recursive: true });
      const path = `${store.dir}/modelli/${name}`;
      await fs.writeFile(path, content);
      await desktop.shell.showItemInFolder(path);
    },

    /**
     * Unica richiesta di rete fatta dall'app: il foglio prezzi configurato dall'utente.
     * Una pagina artifact non può contattare altri siti, quindi si usa `curl`, incluso in Windows 10 e 11.
     */
    async fetchPriceSheet(): Promise<string> {
      const { priceSheetUrl: url } = (await store.invoke('settings', 'getAll', [])) as { priceSheetUrl?: string };
      if (!url) throw new Error('Google Sheet non configurato');
      if (!url.startsWith('https://')) throw new Error('L\'indirizzo del foglio deve iniziare con https://');
      return new Promise((resolve, reject) => {
        let output = '';
        const child = desktop.childProcess.spawn('curl', [
          '--fail', '--silent', '--location', '--max-time', '15', '--proto', '=https', '--proto-redir', '=https', '--', url,
        ]);
        child.stdout.on('data', (chunk) => { output += chunk; });
        child.on('error', reject);
        child.on('close', (code) =>
          code === 0 ? resolve(output) : reject(new Error(`Foglio prezzi non raggiungibile (errore ${code})`)));
      });
    },
  };
};

export type SystemApi = ReturnType<typeof createSystem>;

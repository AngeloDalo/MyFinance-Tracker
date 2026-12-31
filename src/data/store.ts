import type { SqlJsStatic } from 'sql.js';
import { Database } from './database.ts';
import type { DesktopFs } from './desktop.ts';
import { createServices, type Services } from './services/index.ts';

const DAILY_BACKUP = /^myfinance-\d{4}-\d{2}-\d{2}\.db$/;
const DAILY_BACKUPS_KEPT = 10;

export const localDate = (date = new Date()): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/**
 * Possiede l'archivio: il database vive in memoria e dopo ogni modifica viene riscritto su disco.
 * Una modifica è confermata solo quando il file è stato salvato.
 */
export class Store {
  private queue: Promise<unknown> = Promise.resolve();
  private services: Services;
  private readonly sql: SqlJsStatic;
  private readonly fs: DesktopFs;
  readonly dir: string;
  private db: Database;
  private saved: Uint8Array;
  private savedAt = 0;

  private constructor(sql: SqlJsStatic, fs: DesktopFs, dir: string, db: Database, saved: Uint8Array) {
    this.sql = sql;
    this.fs = fs;
    this.dir = dir;
    this.db = db;
    this.saved = saved;
    this.services = createServices(db);
  }

  static async open(sql: SqlJsStatic, fs: DesktopFs, dir: string): Promise<Store> {
    await fs.mkdir(`${dir}/backup`, { recursive: true });
    const path = `${dir}/myfinance.db`;
    // Qualsiasi errore di lettura deve fermare l'avvio: scambiarlo per "archivio nuovo" cancellerebbe i dati.
    const bytes = (await fs.exists(path)) ? await fs.readFile(path) : null;
    if (bytes?.length === 0) throw new Error('Il file dati è vuoto o danneggiato');
    const db = new Database(sql, bytes ?? undefined);
    db.assertIntegrity();
    const store = new Store(sql, fs, dir, db, bytes ?? db.export());
    if (bytes) store.savedAt = (await fs.stat(path)).mtimeMs;
    else await store.write(store.saved);
    return store;
  }

  get dbPath(): string {
    return `${this.dir}/myfinance.db`;
  }

  /** Esegue un'operazione e, se ha modificato qualcosa, salva il file prima di restituire il risultato. */
  invoke(domain: string, method: string, args: unknown[]): Promise<unknown> {
    return this.enqueue(async () => {
      const service = (this.services as unknown as Record<string, Record<string, (...a: unknown[]) => unknown>>)[domain];
      const before = this.db.totalChanges;
      const value = service[method](...args);
      if (this.db.totalChanges !== before) await this.persist();
      return value;
    });
  }

  /** Una copia al giorno, conservando le ultime dieci. */
  dailyBackup(): Promise<void> {
    return this.enqueue(async () => {
      const dir = `${this.dir}/backup`;
      const target = `${dir}/myfinance-${localDate()}.db`;
      if (!(await this.fs.exists(target))) await this.fs.writeFile(target, this.saved);
      const names = (await this.fs.readdir(dir)).map((e) => e.name).filter((n) => DAILY_BACKUP.test(n)).sort();
      for (const old of names.slice(0, -DAILY_BACKUPS_KEPT)) await this.fs.rm(`${dir}/${old}`);
    });
  }

  /** Salva una copia dell'archivio e ne restituisce il percorso. */
  exportBackup(label = 'esportato'): Promise<string> {
    return this.enqueue(() => this.copyTo(label));
  }

  /** Sostituisce i dati con quelli del backup, dopo averlo verificato e aver salvato quelli attuali. */
  restore(bytes: Uint8Array): Promise<void> {
    return this.enqueue(async () => {
      const candidate = this.parse(bytes);
      try {
        await this.copyTo('prima-del-ripristino');
        const content = candidate.export();
        await this.write(content);
      } catch (error) {
        candidate.close();
        throw error;
      }
      this.use(candidate);
    });
  }

  private parse(bytes: Uint8Array): Database {
    try {
      if (bytes.length === 0) throw new Error();
      const candidate = new Database(this.sql, bytes);
      try {
        candidate.assertIntegrity();
      } catch (error) {
        candidate.close();
        throw error;
      }
      return candidate;
    } catch (error) {
      const known = error instanceof Error && error.message.startsWith('Il file');
      throw known ? error : new Error('Il file scelto non è un archivio di MyFinance');
    }
  }

  private async copyTo(label: string): Promise<string> {
    const time = new Date().toTimeString().slice(0, 8).replaceAll(':', '.');
    const path = `${this.dir}/backup/${label}-${localDate()}-${time}.db`;
    await this.fs.writeFile(path, this.saved);
    return path;
  }

  private use(db: Database): void {
    this.db.close();
    this.db = db;
    this.services = createServices(db);
  }

  /** Se il salvataggio fallisce, anche la memoria torna all'ultima versione su disco. */
  private async persist(): Promise<void> {
    try {
      await this.write(this.db.export());
    } catch (error) {
      this.use(new Database(this.sql, this.saved));
      throw new Error(`Modifica non salvata: ${error instanceof Error ? error.message : error}`);
    }
  }

  /** Scrive un file temporaneo e poi lo rinomina, così un'interruzione non lascia un archivio a metà. */
  private async write(bytes: Uint8Array): Promise<void> {
    if (this.savedAt && (await this.fs.exists(this.dbPath)) && (await this.fs.stat(this.dbPath)).mtimeMs !== this.savedAt) {
      throw new Error('l\'archivio è stato modificato da un\'altra finestra. Chiudi e riapri l\'app.');
    }
    const temp = `${this.dbPath}.tmp`;
    await this.fs.writeFile(temp, bytes);
    await this.fs.rename(temp, this.dbPath);
    this.saved = bytes;
    this.savedAt = (await this.fs.stat(this.dbPath)).mtimeMs;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => {});
    return run;
  }
}

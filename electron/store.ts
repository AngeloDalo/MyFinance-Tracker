import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Database } from './database.ts';
import { createServices, type Services } from './services/index.ts';

const DB_FILE = 'myfinance.db';
const DAILY_BACKUP = /^myfinance-\d{4}-\d{2}-\d{2}\.db$/;
const DAILY_BACKUPS_KEPT = 10;

const localDate = (date = new Date()): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/** Possiede il file dati: apertura, copie automatiche, esportazione e ripristino. */
export class Store {
  readonly dataDir: string;
  readonly backupDir: string;
  private db: Database;
  services: Services;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.backupDir = join(dataDir, 'backup');
    mkdirSync(this.backupDir, { recursive: true });
    this.db = new Database(this.dbPath);
    this.services = createServices(this.db);
  }

  get dbPath(): string {
    return join(this.dataDir, DB_FILE);
  }

  /** Una copia al giorno, conservando le ultime dieci. */
  dailyBackup(): void {
    const target = join(this.backupDir, `myfinance-${localDate()}.db`);
    if (!existsSync(target)) this.db.copyTo(target);
    const backups = readdirSync(this.backupDir).filter((f) => DAILY_BACKUP.test(f)).sort();
    for (const old of backups.slice(0, -DAILY_BACKUPS_KEPT)) rmSync(join(this.backupDir, old));
  }

  exportTo(path: string): void {
    // Prima la copia temporanea: se fallisce, il file che l'utente sta sovrascrivendo resta intatto.
    const temp = join(this.dataDir, 'export.tmp');
    rmSync(temp, { force: true });
    try {
      this.db.copyTo(temp);
      copyFileSync(temp, path);
    } finally {
      rmSync(temp, { force: true });
    }
  }

  /** Sostituisce i dati con quelli del backup, dopo averlo verificato e aver salvato quelli attuali. */
  restoreFrom(path: string): void {
    const temp = join(this.dataDir, 'restore.tmp');
    try {
      copyFileSync(path, temp);
      this.validate(temp);
      this.db.copyTo(join(this.backupDir, `prima-del-ripristino-${Date.now()}.db`));
      this.db.close();
      try {
        renameSync(temp, this.dbPath);
      } finally {
        this.db = new Database(this.dbPath);
        this.services = createServices(this.db);
      }
    } finally {
      rmSync(temp, { force: true });
    }
  }

  private validate(path: string): void {
    let candidate: Database;
    try {
      candidate = new Database(path);
    } catch (error) {
      const known = error instanceof Error && error.message.startsWith('Il file');
      throw known ? error : new Error('Il file scelto non è un archivio di MyFinance');
    }
    try {
      candidate.assertIntegrity();
    } finally {
      candidate.close();
    }
  }

  close(): void {
    this.db.close();
  }
}

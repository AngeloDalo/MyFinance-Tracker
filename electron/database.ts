import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import { MIGRATIONS } from './schema.ts';

export type Row = Record<string, unknown>;

/** Firma nell'intestazione del file ("MyFi"): distingue i nostri archivi da altri file SQLite. */
const APPLICATION_ID = 0x4d794669;

/** Colonne salvate come 0/1 in SQLite ma esposte come booleani. */
const BOOLEAN_COLUMNS = new Set(['is_archived', 'is_default', 'is_imported', 'is_completed', 'is_paid']);

const toSql = (value: unknown): SQLInputValue => {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value as SQLInputValue;
};

const fromSql = (row: Row): Row => {
  const result: Row = {};
  for (const [key, value] of Object.entries(row)) {
    result[key] = BOOLEAN_COLUMNS.has(key) ? value === 1 : value;
  }
  return result;
};

/** Wrapper sottile su SQLite: conversione dei tipi, transazioni annidabili, migrazioni. */
export class Database {
  private readonly raw: DatabaseSync;
  private savepoints = 0;

  constructor(path: string) {
    this.raw = new DatabaseSync(path);
    this.raw.exec('PRAGMA foreign_keys = ON');
    this.raw.exec('PRAGMA synchronous = FULL');
    this.migrate();
  }

  get version(): number {
    return this.get<{ user_version: number }>('PRAGMA user_version')!.user_version;
  }

  private migrate(): void {
    const { application_id: appId } = this.get<{ application_id: number }>('PRAGMA application_id')!;
    const { tables } = this.get<{ tables: number }>('SELECT COUNT(*) AS tables FROM sqlite_schema')!;
    if (tables > 0 && appId !== APPLICATION_ID) {
      this.raw.close();
      throw new Error('Il file scelto non è un archivio di MyFinance');
    }
    const current = this.version;
    if (current > MIGRATIONS.length) {
      this.raw.close();
      throw new Error('Il file dati è stato creato da una versione più recente di MyFinance. Aggiorna l\'app.');
    }
    for (let v = current; v < MIGRATIONS.length; v++) {
      this.tx(() => {
        this.raw.exec(MIGRATIONS[v]);
        this.raw.exec(`PRAGMA application_id = ${APPLICATION_ID}`);
        this.raw.exec(`PRAGMA user_version = ${v + 1}`);
      });
    }
  }

  all<T = Row>(sql: string, ...params: unknown[]): T[] {
    return this.raw.prepare(sql).all(...params.map(toSql)).map((r) => fromSql(r as Row) as T);
  }

  get<T = Row>(sql: string, ...params: unknown[]): T | undefined {
    const row = this.raw.prepare(sql).get(...params.map(toSql));
    return row ? (fromSql(row as Row) as T) : undefined;
  }

  /** Restituisce il numero di righe modificate. */
  run(sql: string, ...params: unknown[]): number {
    return Number(this.raw.prepare(sql).run(...params.map(toSql)).changes);
  }

  // I nomi di tabelle e colonne arrivano solo dal codice dei servizi, mai dall'interfaccia.
  insert(table: string, values: Row): void {
    const keys = Object.keys(values);
    this.run(
      `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
      ...Object.values(values),
    );
  }

  /**
   * Aggiorna le sole colonne ammesse e presenti in `values`.
   * Una chiave presente ma `undefined` svuota il campo: è così che i form indicano un campo cancellato.
   */
  update(table: string, id: string, values: object, allowed: readonly string[]): void {
    const source = values as Row;
    const keys = allowed.filter((k) => k in source);
    if (keys.length === 0) return;
    const changed = this.run(
      `UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
      ...keys.map((k) => source[k]),
      id,
    );
    if (changed === 0) throw new Error('Elemento non trovato');
  }

  /** Esegue `fn` in transazione: tutto o niente. Se annidata usa un savepoint. */
  tx<T>(fn: () => T): T {
    const nested = this.raw.isTransaction;
    const savepoint = `sp_${this.savepoints++}`;
    this.raw.exec(nested ? `SAVEPOINT ${savepoint}` : 'BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.raw.exec(nested ? `RELEASE ${savepoint}` : 'COMMIT');
      return result;
    } catch (error) {
      if (this.raw.isTransaction) {
        this.raw.exec(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}` : 'ROLLBACK');
      }
      throw error;
    }
  }

  assertIntegrity(): void {
    const { integrity_check: result } = this.get<{ integrity_check: string }>('PRAGMA integrity_check')!;
    if (result !== 'ok') throw new Error('Il file dati è danneggiato');
  }

  /** Copia consistente del database in un nuovo file (che non deve esistere). */
  copyTo(path: string): void {
    this.run('VACUUM INTO ?', path);
  }

  close(): void {
    this.raw.close();
  }
}

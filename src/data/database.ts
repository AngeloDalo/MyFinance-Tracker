import type { Database as SqlJsDatabase, SqlJsStatic, SqlValue } from 'sql.js';
import { MIGRATIONS } from './schema.ts';

export type Row = Record<string, unknown>;

/** Firma nell'intestazione del file ("MyFi"): distingue i nostri archivi da altri file SQLite. */
const APPLICATION_ID = 0x4d794669;

/** Colonne salvate come 0/1 in SQLite ma esposte come booleani. */
const BOOLEAN_COLUMNS = new Set(['is_archived', 'is_default', 'is_imported', 'is_completed', 'is_paid']);

const toSql = (value: unknown): SqlValue => {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value as SqlValue;
};

const fromSql = (row: Row): Row => {
  const result: Row = {};
  for (const [key, value] of Object.entries(row)) {
    result[key] = BOOLEAN_COLUMNS.has(key) ? value === 1 : value;
  }
  return result;
};

/**
 * Wrapper sottile su SQLite (sql.js, in memoria): conversione dei tipi, transazioni annidabili, migrazioni.
 * Il salvataggio su disco è compito di `Store`.
 */
export class Database {
  private readonly raw: SqlJsDatabase;
  private depth = 0;

  constructor(sql: SqlJsStatic, bytes?: Uint8Array) {
    this.raw = new sql.Database(bytes);
    try {
      this.raw.exec('PRAGMA foreign_keys = ON');
      this.migrate();
    } catch (error) {
      this.raw.close();
      throw error;
    }
  }

  get version(): number {
    return this.get<{ user_version: number }>('PRAGMA user_version')!.user_version;
  }

  private migrate(): void {
    const { application_id: appId } = this.get<{ application_id: number }>('PRAGMA application_id')!;
    const { tables } = this.get<{ tables: number }>('SELECT COUNT(*) AS tables FROM sqlite_schema')!;
    if (tables > 0 && appId !== APPLICATION_ID) {
      throw new Error('Il file scelto non è un archivio di MyFinance');
    }
    const current = this.version;
    if (current > MIGRATIONS.length) {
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
    const statement = this.raw.prepare(sql, params.map(toSql));
    try {
      const rows: T[] = [];
      while (statement.step()) rows.push(fromSql(statement.getAsObject()) as T);
      return rows;
    } finally {
      statement.free();
    }
  }

  get<T = Row>(sql: string, ...params: unknown[]): T | undefined {
    return this.all<T>(sql, ...params)[0];
  }

  /** Restituisce il numero di righe modificate. */
  run(sql: string, ...params: unknown[]): number {
    this.raw.run(sql, params.map(toSql));
    return this.raw.getRowsModified();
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
    const savepoint = `sp_${this.depth}`;
    const nested = this.depth > 0;
    this.raw.exec(nested ? `SAVEPOINT ${savepoint}` : 'BEGIN');
    this.depth++;
    try {
      const result = fn();
      this.raw.exec(nested ? `RELEASE ${savepoint}` : 'COMMIT');
      return result;
    } catch (error) {
      this.raw.exec(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}` : 'ROLLBACK');
      throw error;
    } finally {
      this.depth--;
    }
  }

  assertIntegrity(): void {
    const { integrity_check: result } = this.get<{ integrity_check: string }>('PRAGMA integrity_check')!;
    if (result !== 'ok') throw new Error('Il file dati è danneggiato');
  }

  /** Totale delle righe modificate dall'apertura: se non cambia, non c'è nulla da salvare. */
  get totalChanges(): number {
    return this.get<{ n: number }>('SELECT total_changes() AS n')!.n;
  }

  /** Il contenuto del file SQLite. */
  export(): Uint8Array {
    const bytes = this.raw.export();
    // sql.js riapre il database dopo l'esportazione, perdendo i PRAGMA di connessione.
    this.raw.exec('PRAGMA foreign_keys = ON');
    return bytes;
  }

  close(): void {
    this.raw.close();
  }
}

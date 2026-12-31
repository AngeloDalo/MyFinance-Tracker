import { randomUUID } from 'node:crypto';
import type { Database } from '../database.ts';

export const newId = (): string => randomUUID();
export const now = (): string => new Date().toISOString();

const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
};

/** Arrotonda un importo ai centesimi. */
export const money = (value: number): number => round(value, 2);
/** Quantità e prezzi unitari: 8 decimali, servono per le criptovalute. */
export const precise = (value: number): number => round(value, 8);

export const assertAmount = (value: number, label = 'Importo'): number => {
  if (!Number.isFinite(value) || money(value) <= 0) throw new Error(`${label} non valido`);
  return money(value);
};

/** Somma `delta` (anche negativo) al saldo della banca. */
export const adjustBalance = (db: Database, bankId: string, delta: number): void => {
  const changed = db.run(
    'UPDATE banks SET balance = ROUND(balance + ?, 2), updated_at = ? WHERE id = ?',
    delta, now(), bankId,
  );
  if (changed === 0) throw new Error('Banca non trovata');
};

export const groupBy = <T>(rows: T[], key: (row: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
};

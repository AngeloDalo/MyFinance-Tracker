import type { Services } from '../data/services/index.ts';
import type { Store } from '../data/store.ts';
import type { SystemApi } from '../data/system.ts';

type Remote<T> = {
  [D in keyof T]: {
    [M in keyof T[D]]: T[D][M] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never;
  };
};

export type Result = { success: boolean; error?: string };

let backend: { store: Store; system: SystemApi } | null = null;

export const connectApi = (store: Store, system: SystemApi): void => {
  backend = { store, system };
};

const call = async (domain: string, method: string, args: unknown[]): Promise<unknown> => {
  if (!backend) throw new Error('Archivio non ancora aperto');
  if (domain !== 'system') return backend.store.invoke(domain, method, args);
  return (backend.system as unknown as Record<string, (...a: unknown[]) => unknown>)[method](...args);
};

/**
 * Accesso ai dati: `api.banks.create(...)` esegue l'operazione in `src/data/services` e la salva su disco.
 * I tipi derivano direttamente dai servizi.
 */
export const api = new Proxy({}, {
  get: (_target, domain: string) =>
    new Proxy({}, { get: (_t, method: string) => (...args: unknown[]) => call(domain, method, args) }),
}) as Remote<Services & { system: SystemApi }>;

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Errore imprevisto';

/** Esegue una scrittura e poi `refresh`, traducendo le eccezioni in `{ success, error }`. */
export const attempt = async (action: () => Promise<unknown>, refresh?: () => Promise<unknown>): Promise<Result> => {
  try {
    await action();
    await refresh?.();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
};

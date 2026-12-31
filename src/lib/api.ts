import type { Services } from '../../electron/services/index.ts';
import type { SystemApi } from '../../electron/main.ts';

type Reply = { ok: true; value: unknown } | { ok: false; error: string };

declare global {
  interface Window {
    myfinance: { invoke: (domain: string, method: string, args: unknown[]) => Promise<Reply> };
  }
}

type Remote<T> = {
  [D in keyof T]: {
    [M in keyof T[D]]: T[D][M] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never;
  };
};

export type Result<T = unknown> = { success: boolean; error?: string } & Partial<T>;

const domain = (name: string) =>
  new Proxy({}, {
    get: (_target, method: string) => async (...args: unknown[]) => {
      const reply = await window.myfinance.invoke(name, method, args);
      if (reply.ok === false) throw new Error(reply.error);
      return reply.value;
    },
  });

/**
 * Accesso ai dati: `api.banks.create(...)` esegue `banks.create` nel processo principale.
 * I tipi derivano direttamente dai servizi in `electron/services`.
 */
export const api = new Proxy({}, { get: (_target, name: string) => domain(name) }) as Remote<Services & { system: SystemApi }>;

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

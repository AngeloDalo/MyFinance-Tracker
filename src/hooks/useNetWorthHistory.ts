import { useCallback, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useLoader } from './useLoader';
import type { NetWorthEntry } from '../types/app';

export type { NetWorthEntry };

const today = (): string => {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};

export function useNetWorthHistory() {
  const [history, setHistory] = useState<NetWorthEntry[]>([]);
  const lastSaved = useRef<string | null>(null);

  const refetch = useCallback(async () => setHistory(await api.netWorth.list()), []);
  const { loading } = useLoader(refetch);

  // Salva o aggiorna il patrimonio netto di oggi
  const saveNetWorth = useCallback(async (value: number) => {
    const key = `${today()}:${value}`;
    if (lastSaved.current === key) return;
    lastSaved.current = key;
    try {
      await api.netWorth.save(today(), value);
      await refetch();
    } catch (error) {
      lastSaved.current = null;
      console.error('Errore nel salvataggio del patrimonio netto:', error);
    }
  }, [refetch]);

  return { history, loading, saveNetWorth, refetch };
}

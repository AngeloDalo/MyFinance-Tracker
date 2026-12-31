// Prezzi degli investimenti da un foglio Google pubblicato come CSV (facoltativo).
//
// - Colonna A (dalla riga 2): ticker dell'asset
// - Colonna E (dalla riga 2): prezzo in EUR
//
// È l'unica funzione che usa la rete, e solo quando l'utente avvia la sincronizzazione.
import { api } from './api.ts';
import { getSettings } from './settings.ts';

let lastSync: Date | null = null;

export const getGoogleSheetUrl = (): string => getSettings().priceSheetUrl ?? '';
export const isSheetConfigured = (): boolean => getGoogleSheetUrl() !== '';
export const getLastSyncTime = (): Date | null => lastSync;

const parseCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  return [...cells, current];
};

/** Accetta il formato italiano (1.234,56) e quello inglese (1234.56). */
export const parsePrice = (text: string): number => {
  const value = text.trim();
  const isItalian = value.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(value);
  return parseFloat(isItalian ? value.replace(/\./g, '').replace(',', '.') : value) || 0;
};

export const parsePriceCsv = (csv: string): Map<string, number> => {
  const prices = new Map<string, number>();
  for (const line of csv.trim().split('\n').slice(1)) {
    const cells = parseCsvLine(line);
    const ticker = (cells[0] ?? '').trim().toUpperCase();
    const price = parsePrice(cells[4] ?? '');
    if (ticker && price > 0) prices.set(ticker, price);
  }
  return prices;
};

export const fetchPricesFromSheet = async (): Promise<Map<string, number>> => {
  const prices = parsePriceCsv(await api.system.fetchPriceSheet());
  lastSync = new Date();
  return prices;
};

// Price Service - Fetch prices from Google Sheets
//
// Struttura del foglio:
// - Colonna A (dalla riga 2): Ticker dell'asset
// - Colonna E (dalla riga 2): Prezzo in EUR
//
// Setup:
// 1. Pubblica il foglio: File > Condividi > Pubblica sul web > CSV
// 2. Copia l'URL e incollalo nelle Impostazioni

// Cache duration in milliseconds (5 minutes - shorter for auto-sync)
const CACHE_DURATION = 5 * 60 * 1000;

// Auto-sync interval (1 hour)
const AUTO_SYNC_INTERVAL = 60 * 60 * 1000;

interface PriceData {
  ticker: string;
  price: number;
  currency: string;
  lastUpdated: Date;
}

interface PriceCache {
  data: Map<string, PriceData>;
  lastFetch: number;
}

let priceCache: PriceCache = {
  data: new Map(),
  lastFetch: 0,
};

// Auto-sync state
let autoSyncInterval: ReturnType<typeof setInterval> | null = null;
let autoSyncCallback: ((prices: Map<string, PriceData>) => void) | null = null;

/**
 * Parse CSV with specific column structure:
 * - Column A (index 0): Ticker
 * - Column E (index 4): Price in EUR
 */
const parseCsvByColumns = (csv: string): { ticker: string; price: number }[] => {
  const lines = csv.trim().split('\n');
  if (lines.length < 2) return [];

  const results: { ticker: string; price: number }[] = [];

  // Start from row 2 (index 1) to skip header
  for (let i = 1; i < lines.length; i++) {
    // Handle CSV with possible quoted values
    const values = parseCSVLine(lines[i]);

    // Column A = index 0 (Ticker)
    // Column E = index 4 (Price)
    const ticker = (values[0] || '').trim().toUpperCase();
    const priceStr = (values[4] || '').trim();

    if (ticker && priceStr) {
      // Handle European number format (comma as decimal separator)
      const price = parseFloat(priceStr.replace(/\./g, '').replace(',', '.')) || 0;
      if (price > 0) {
        results.push({ ticker, price });
      }
    }
  }

  return results;
};

/**
 * Parse a single CSV line handling quoted values
 */
const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);

  return result;
};

/**
 * Fetch with timeout to prevent hanging
 */
const fetchWithTimeout = async (url: string, timeout = 10000): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Fetch prices from Google Sheets
 */
export const fetchPricesFromSheet = async (forceRefresh = false): Promise<Map<string, PriceData>> => {
  let sheetUrl: string | null = null;

  try {
    sheetUrl = localStorage.getItem('priceSheetUrl');
  } catch (e) {
    console.error('[PriceService] Errore lettura localStorage:', e);
    return new Map();
  }

  if (!sheetUrl) {
    console.warn('[PriceService] Google Sheet URL non configurato.');
    return new Map();
  }

  // Check cache (skip if force refresh)
  const now = Date.now();
  if (!forceRefresh && priceCache.lastFetch > 0 && now - priceCache.lastFetch < CACHE_DURATION) {
    return priceCache.data;
  }

  try {
    console.log('[PriceService] Fetching prices from:', sheetUrl.substring(0, 50) + '...');

    const response = await fetchWithTimeout(sheetUrl, 15000); // 15 second timeout

    if (!response.ok) {
      throw new Error(`Errore nel recupero prezzi: ${response.status}`);
    }

    const csvText = await response.text();

    // Debug: log first 500 chars of response
    console.log('[PriceService] CSV ricevuto (primi 500 caratteri):', csvText.substring(0, 500));

    const rows = parseCsvByColumns(csvText);

    // Debug: log parsed rows
    console.log('[PriceService] Righe parsate:', rows.length);

    const prices = new Map<string, PriceData>();

    rows.forEach(({ ticker, price }) => {
      prices.set(ticker, {
        ticker,
        price,
        currency: 'EUR',
        lastUpdated: new Date(),
      });
    });

    // Update cache
    priceCache = {
      data: prices,
      lastFetch: now,
    };

    console.log(`[PriceService] Sincronizzati ${prices.size} prezzi dal foglio Google`);

    return prices;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('[PriceService] Timeout nel recupero prezzi (15s)');
    } else {
      console.error('[PriceService] Errore nel recupero prezzi:', error);
    }
    // Return cached data if available
    return priceCache.data;
  }
};

/**
 * Get price for a specific ticker
 */
export const getPrice = async (ticker: string): Promise<PriceData | null> => {
  const prices = await fetchPricesFromSheet();
  return prices.get(ticker.toUpperCase()) || null;
};

/**
 * Get prices for multiple tickers
 */
export const getPrices = async (tickers: string[]): Promise<Map<string, PriceData>> => {
  const allPrices = await fetchPricesFromSheet();
  const result = new Map<string, PriceData>();

  tickers.forEach(ticker => {
    const price = allPrices.get(ticker.toUpperCase());
    if (price) {
      result.set(ticker.toUpperCase(), price);
    }
  });

  return result;
};

/**
 * Set Google Sheet URL
 */
export const setGoogleSheetUrl = (url: string): void => {
  try {
    console.log('[PriceService] Saving URL to localStorage:', url ? url.substring(0, 50) + '...' : '(empty)');
    localStorage.setItem('priceSheetUrl', url);
    // Verify the save
    const saved = localStorage.getItem('priceSheetUrl');
    if (saved !== url) {
      console.error('[PriceService] URL not saved correctly! Expected:', url, 'Got:', saved);
    } else {
      console.log('[PriceService] URL saved successfully');
    }
  } catch (e) {
    console.error('[PriceService] Error saving URL to localStorage:', e);
  }
  // Clear cache to force refresh
  priceCache = {
    data: new Map(),
    lastFetch: 0,
  };
};

/**
 * Get current Google Sheet URL
 */
export const getGoogleSheetUrl = (): string => {
  try {
    const url = localStorage.getItem('priceSheetUrl') || '';
    console.log('[PriceService] Getting URL from localStorage:', url ? url.substring(0, 50) + '...' : '(empty)');
    return url;
  } catch (e) {
    console.error('[PriceService] Error reading URL from localStorage:', e);
    return '';
  }
};

/**
 * Clear price cache
 */
export const clearPriceCache = (): void => {
  priceCache = {
    data: new Map(),
    lastFetch: 0,
  };
};

/**
 * Check if Google Sheet is configured
 */
export const isSheetConfigured = (): boolean => {
  try {
    const url = localStorage.getItem('priceSheetUrl');
    return !!url && url.length > 0;
  } catch (e) {
    console.error('[PriceService] Error checking localStorage:', e);
    return false;
  }
};

/**
 * Get last sync timestamp
 */
export const getLastSyncTime = (): Date | null => {
  if (priceCache.lastFetch === 0) return null;
  return new Date(priceCache.lastFetch);
};

/**
 * Start automatic price sync (every hour)
 */
export const startAutoSync = (
  onSync: (prices: Map<string, PriceData>) => void
): void => {
  // Stop existing interval if any
  stopAutoSync();

  if (!isSheetConfigured()) {
    console.log('[PriceService] Auto-sync non avviato: Google Sheet non configurato');
    return;
  }

  autoSyncCallback = onSync;

  // Initial sync
  fetchPricesFromSheet(true).then(prices => {
    if (prices.size > 0 && autoSyncCallback) {
      autoSyncCallback(prices);
    }
  });

  // Set up hourly sync
  autoSyncInterval = setInterval(async () => {
    console.log('[PriceService] Sincronizzazione automatica in corso...');
    const prices = await fetchPricesFromSheet(true);
    if (prices.size > 0 && autoSyncCallback) {
      autoSyncCallback(prices);
    }
  }, AUTO_SYNC_INTERVAL);

  console.log('[PriceService] Sincronizzazione automatica avviata (ogni ora)');
};

/**
 * Stop automatic price sync
 */
export const stopAutoSync = (): void => {
  if (autoSyncInterval) {
    clearInterval(autoSyncInterval);
    autoSyncInterval = null;
    autoSyncCallback = null;
    console.log('[PriceService] Sincronizzazione automatica fermata');
  }
};

/**
 * Check if auto-sync is running
 */
export const isAutoSyncRunning = (): boolean => {
  return autoSyncInterval !== null;
};

/**
 * Get auto-sync interval in milliseconds
 */
export const getAutoSyncInterval = (): number => {
  return AUTO_SYNC_INTERVAL;
};

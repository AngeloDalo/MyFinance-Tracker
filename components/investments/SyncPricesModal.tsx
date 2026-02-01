import React, { useState, useEffect } from 'react';
import { X, Loader2, RefreshCw, CheckCircle, AlertCircle, ExternalLink } from 'lucide-react';
import { fetchPricesFromSheet, isSheetConfigured, getGoogleSheetUrl } from '../../lib/priceService';
import type { Investment } from '../../types/investment';

interface SyncPricesModalProps {
  isOpen: boolean;
  onClose: () => void;
  investments: Investment[];
  onUpdatePrice: (investmentId: string, data: { price: number }) => Promise<{ success: boolean; error?: string }>;
}

interface PriceUpdateResult {
  ticker: string;
  assetName: string;
  oldPrice: number;
  newPrice: number;
  status: 'updated' | 'unchanged' | 'not_found' | 'error';
  error?: string;
}

export const SyncPricesModal: React.FC<SyncPricesModalProps> = ({
  isOpen,
  onClose,
  investments,
  onUpdatePrice,
}) => {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PriceUpdateResult[]>([]);
  const [step, setStep] = useState<'ready' | 'fetching' | 'updating' | 'done'>('ready');
  const [progress, setProgress] = useState(0);

  const sheetConfigured = isSheetConfigured();
  const sheetUrl = getGoogleSheetUrl();

  useEffect(() => {
    if (isOpen) {
      setResults([]);
      setStep('ready');
      setProgress(0);
    }
  }, [isOpen]);

  const handleSync = async () => {
    if (!sheetConfigured) return;

    setLoading(true);
    setStep('fetching');
    setResults([]);

    try {
      // Fetch prices from Google Sheet (force refresh)
      const prices = await fetchPricesFromSheet(true);

      console.log('[SyncModal] Prezzi recuperati:', prices.size);
      console.log('[SyncModal] Ticker nel foglio:', Array.from(prices.keys()));

      const openInvs = investments.filter(i => i.status === 'open' || i.status === 'partial');
      console.log('[SyncModal] Ticker investimenti:', openInvs.map(i => i.isin_ticker.toUpperCase()));

      if (prices.size === 0) {
        setResults([{
          ticker: '-',
          assetName: 'Errore',
          oldPrice: 0,
          newPrice: 0,
          status: 'error',
          error: 'Nessun prezzo trovato nel foglio Google. Verifica URL e formato. L\'URL deve essere quello di pubblicazione CSV.',
        }]);
        setStep('done');
        setLoading(false);
        return;
      }

      setStep('updating');

      // Update each investment
      const updateResults: PriceUpdateResult[] = [];
      const openInvestments = investments.filter(i => i.status === 'open' || i.status === 'partial');

      for (let i = 0; i < openInvestments.length; i++) {
        const inv = openInvestments[i];
        const ticker = inv.isin_ticker.toUpperCase();
        const priceData = prices.get(ticker);

        setProgress(Math.round(((i + 1) / openInvestments.length) * 100));

        if (!priceData) {
          updateResults.push({
            ticker,
            assetName: inv.asset_name,
            oldPrice: inv.current_price || 0,
            newPrice: 0,
            status: 'not_found',
          });
          continue;
        }

        const oldPrice = inv.current_price || 0;
        const newPrice = priceData.price;

        // Skip if price hasn't changed significantly (less than 0.01%)
        if (Math.abs(newPrice - oldPrice) / oldPrice < 0.0001 && oldPrice > 0) {
          updateResults.push({
            ticker,
            assetName: inv.asset_name,
            oldPrice,
            newPrice,
            status: 'unchanged',
          });
          continue;
        }

        // Update price
        const result = await onUpdatePrice(inv.id, { price: newPrice });

        if (result.success) {
          updateResults.push({
            ticker,
            assetName: inv.asset_name,
            oldPrice,
            newPrice,
            status: 'updated',
          });
        } else {
          updateResults.push({
            ticker,
            assetName: inv.asset_name,
            oldPrice,
            newPrice,
            status: 'error',
            error: result.error,
          });
        }
      }

      setResults(updateResults);
      setStep('done');
    } catch (error) {
      setResults([{
        ticker: '-',
        assetName: 'Errore',
        oldPrice: 0,
        newPrice: 0,
        status: 'error',
        error: error instanceof Error ? error.message : 'Errore durante la sincronizzazione',
      }]);
      setStep('done');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const getStatusIcon = (status: PriceUpdateResult['status']) => {
    switch (status) {
      case 'updated':
        return <CheckCircle className="w-4 h-4 text-emerald-400" />;
      case 'unchanged':
        return <RefreshCw className="w-4 h-4 text-gray-400" />;
      case 'not_found':
        return <AlertCircle className="w-4 h-4 text-amber-400" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
    }
  };

  const getStatusText = (status: PriceUpdateResult['status']) => {
    switch (status) {
      case 'updated':
        return 'Aggiornato';
      case 'unchanged':
        return 'Invariato';
      case 'not_found':
        return 'Non trovato';
      case 'error':
        return 'Errore';
    }
  };

  const updatedCount = results.filter(r => r.status === 'updated').length;
  const notFoundCount = results.filter(r => r.status === 'not_found').length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Sincronizza Prezzi</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {!sheetConfigured ? (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-400 font-medium">Google Sheet non configurato</p>
                  <p className="text-sm text-amber-400/80 mt-1">
                    Vai nelle Impostazioni per configurare l'URL del tuo Google Sheet con i prezzi.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {step === 'ready' && (
                <div className="space-y-4">
                  <div className="p-4 bg-[#0a0a0a] rounded-lg">
                    <p className="text-sm text-gray-400 mb-2">Google Sheet configurato:</p>
                    <div className="flex items-center gap-2">
                      <code className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded flex-1 truncate">
                        {sheetUrl}
                      </code>
                      <a
                        href={sheetUrl.replace('/export?format=csv', '')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-gray-400 hover:text-white transition-colors"
                        title="Apri foglio"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>

                  <div className="p-4 bg-[#0a0a0a] rounded-lg">
                    <p className="text-sm text-gray-400">
                      Verranno sincronizzati i prezzi per <span className="text-white font-medium">
                        {investments.filter(i => i.status === 'open' || i.status === 'partial').length}
                      </span> posizioni aperte.
                    </p>
                    <p className="text-xs text-gray-500 mt-2">
                      I ticker nel foglio devono corrispondere esattamente a quelli degli investimenti.
                    </p>
                  </div>
                </div>
              )}

              {(step === 'fetching' || step === 'updating') && (
                <div className="p-8 text-center">
                  <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
                  <p className="text-gray-400">
                    {step === 'fetching' ? 'Recupero prezzi dal foglio Google...' : `Aggiornamento prezzi... ${progress}%`}
                  </p>
                  {step === 'updating' && (
                    <div className="w-full bg-gray-800 rounded-full h-2 mt-4">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {step === 'done' && results.length > 0 && (
                <div className="space-y-4">
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
                      <p className="text-2xl font-bold text-emerald-400">{updatedCount}</p>
                      <p className="text-xs text-emerald-400/80">Aggiornati</p>
                    </div>
                    <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-center">
                      <p className="text-2xl font-bold text-amber-400">{notFoundCount}</p>
                      <p className="text-xs text-amber-400/80">Non trovati</p>
                    </div>
                    <div className="p-3 bg-gray-500/10 border border-gray-500/30 rounded-lg text-center">
                      <p className="text-2xl font-bold text-gray-400">{results.length - updatedCount - notFoundCount}</p>
                      <p className="text-xs text-gray-400/80">Invariati</p>
                    </div>
                  </div>

                  {/* Results table */}
                  <div className="border border-gray-800 rounded-lg overflow-hidden">
                    <div className="max-h-64 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#0a0a0a] sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left text-gray-400 font-medium">Asset</th>
                            <th className="px-3 py-2 text-right text-gray-400 font-medium">Vecchio</th>
                            <th className="px-3 py-2 text-right text-gray-400 font-medium">Nuovo</th>
                            <th className="px-3 py-2 text-center text-gray-400 font-medium">Stato</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.map((result, index) => (
                            <tr key={index} className="border-t border-gray-800">
                              <td className="px-3 py-2">
                                <p className="text-white">{result.assetName}</p>
                                <p className="text-xs text-gray-500">{result.ticker}</p>
                              </td>
                              <td className="px-3 py-2 text-right text-gray-400">
                                {result.oldPrice > 0 ? formatCurrency(result.oldPrice) : '-'}
                              </td>
                              <td className="px-3 py-2 text-right text-white">
                                {result.newPrice > 0 ? formatCurrency(result.newPrice) : '-'}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center justify-center gap-1.5">
                                  {getStatusIcon(result.status)}
                                  <span className={`text-xs ${
                                    result.status === 'updated' ? 'text-emerald-400' :
                                    result.status === 'not_found' ? 'text-amber-400' :
                                    result.status === 'error' ? 'text-red-400' :
                                    'text-gray-400'
                                  }`}>
                                    {getStatusText(result.status)}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {notFoundCount > 0 && (
                    <p className="text-xs text-amber-400/80">
                      Aggiungi i ticker mancanti al tuo Google Sheet per sincronizzarli.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-4 border-t border-gray-800">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
          >
            {step === 'done' ? 'Chiudi' : 'Annulla'}
          </button>
          {sheetConfigured && step !== 'done' && (
            <button
              onClick={handleSync}
              disabled={loading}
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Sincronizza Prezzi
                </>
              )}
            </button>
          )}
          {step === 'done' && (
            <button
              onClick={() => {
                setStep('ready');
                setResults([]);
              }}
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Sincronizza di Nuovo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

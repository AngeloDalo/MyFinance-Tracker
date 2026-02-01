import React, { useState, useEffect } from 'react';
import { X, Loader2, TrendingUp, TrendingDown } from 'lucide-react';
import type { Investment } from '../../types/investment';

interface UpdatePriceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (investmentId: string, data: { price: number }) => Promise<{ success: boolean; error?: string }>;
  investment: Investment | null;
}

export const UpdatePriceModal: React.FC<UpdatePriceModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  investment,
}) => {
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && investment) {
      setPrice(investment.current_price?.toString() || '');
      setError(null);
    }
  }, [isOpen, investment]);

  const priceNum = parseFloat(price) || 0;

  // Calculate preview P&L
  const calculatePreview = () => {
    if (!investment || priceNum <= 0) return null;

    const quantity = investment.total_quantity || 0;
    const avgPrice = investment.average_price || 0;

    const newValue = priceNum * quantity;
    const costBasis = avgPrice * quantity;
    const pnl = newValue - costBasis;
    const pnlPercent = costBasis > 0 ? (pnl / costBasis) * 100 : 0;

    return { newValue, pnl, pnlPercent };
  };

  const preview = calculatePreview();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!investment) {
      setError('Investimento non trovato');
      return;
    }

    if (priceNum <= 0) {
      setError('Inserisci un prezzo valido');
      return;
    }

    setLoading(true);
    const result = await onSubmit(investment.id, { price: priceNum });
    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Errore nell\'aggiornamento');
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  if (!isOpen || !investment) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Aggiorna Prezzo</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Asset Info */}
          <div className="p-3 bg-[#0a0a0a] rounded-lg">
            <p className="text-white font-medium">{investment.asset_name}</p>
            <p className="text-sm text-gray-400">{investment.isin_ticker}</p>
            <div className="flex justify-between mt-2 text-sm">
              <span className="text-gray-500">Prezzo Attuale:</span>
              <span className="text-white">{formatCurrency(investment.current_price || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Quantita:</span>
              <span className="text-white">{investment.total_quantity}</span>
            </div>
          </div>

          {/* New Price */}
          <div>
            <label htmlFor="price" className="block text-sm font-medium text-gray-300 mb-2">
              Nuovo Prezzo *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
                autoFocus
              />
            </div>
          </div>

          {/* Preview */}
          {preview && (
            <div className="p-3 bg-[#0a0a0a] rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Nuovo Valore:</span>
                <span className="text-white">{formatCurrency(preview.newValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Guadagno/Perdita:</span>
                <span className={`flex items-center gap-1 ${preview.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {preview.pnl >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {preview.pnl >= 0 ? '+' : ''}{formatCurrency(preview.pnl)} ({preview.pnl >= 0 ? '+' : ''}{preview.pnlPercent.toFixed(2)}%)
                </span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                'Aggiorna'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

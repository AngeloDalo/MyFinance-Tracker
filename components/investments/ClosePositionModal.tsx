import React, { useState, useEffect } from 'react';
import { X, Loader2, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import type { Investment, ClosePositionData } from '../../types/investment';

interface ClosePositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (investmentId: string, data: ClosePositionData) => Promise<{ success: boolean; error?: string }>;
  investment: Investment | null;
}

export const ClosePositionModal: React.FC<ClosePositionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  investment,
}) => {
  const [transactionDate, setTransactionDate] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [fees, setFees] = useState('0');
  const [quantity, setQuantity] = useState('');
  const [isPartialSell, setIsPartialSell] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && investment) {
      const today = new Date().toISOString().split('T')[0];
      setTransactionDate(today);
      setPricePerUnit(investment.current_price?.toString() || '');
      setFees('0');
      setQuantity((investment.total_quantity || 0).toString());
      setIsPartialSell(false);
      setError(null);
    }
  }, [isOpen, investment]);

  const priceNum = parseFloat(pricePerUnit) || 0;
  const feesNum = parseFloat(fees) || 0;
  const quantityNum = parseFloat(quantity) || 0;
  const maxQuantity = investment?.total_quantity || 0;

  // Calculate P&L preview
  const calculatePnl = () => {
    if (!investment || priceNum <= 0 || quantityNum <= 0) return null;

    const avgPrice = investment.average_price || 0;
    const sellValue = priceNum * quantityNum;
    const costBasis = avgPrice * quantityNum;
    const grossPnl = sellValue - costBasis;
    const netPnl = grossPnl - feesNum;
    const pnlPercent = costBasis > 0 ? (netPnl / costBasis) * 100 : 0;

    return { sellValue, costBasis, grossPnl, netPnl, pnlPercent };
  };

  const pnl = calculatePnl();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!investment) {
      setError('Investimento non trovato');
      return;
    }

    if (!transactionDate) {
      setError('Seleziona la data di vendita');
      return;
    }

    if (priceNum <= 0) {
      setError('Inserisci un prezzo di vendita valido');
      return;
    }

    if (feesNum < 0) {
      setError('Le commissioni non possono essere negative');
      return;
    }

    if (quantityNum <= 0 || quantityNum > maxQuantity) {
      setError(`La quantita deve essere tra 1 e ${maxQuantity}`);
      return;
    }

    setLoading(true);
    const result = await onSubmit(investment.id, {
      transaction_date: transactionDate,
      price_per_unit: priceNum,
      fees: feesNum,
      quantity: isPartialSell ? quantityNum : undefined,
    });
    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Errore nella chiusura');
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

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Chiudi Posizione</h2>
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
            <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
              <div>
                <span className="text-gray-500">Quantita:</span>
                <span className="text-white ml-2">{investment.total_quantity}</span>
              </div>
              <div>
                <span className="text-gray-500">Prezzo Carico:</span>
                <span className="text-white ml-2">{formatCurrency(investment.average_price || 0)}</span>
              </div>
            </div>
          </div>

          {/* Partial Sell Toggle */}
          <div className="flex items-center gap-3 p-3 bg-[#0a0a0a] rounded-lg">
            <input
              type="checkbox"
              id="partialSell"
              checked={isPartialSell}
              onChange={(e) => {
                setIsPartialSell(e.target.checked);
                if (!e.target.checked) {
                  setQuantity(maxQuantity.toString());
                }
              }}
              className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-emerald-500 focus:ring-emerald-500"
            />
            <label htmlFor="partialSell" className="text-sm text-gray-300">
              Vendita parziale
            </label>
          </div>

          {/* Quantity (if partial) */}
          {isPartialSell && (
            <div>
              <label htmlFor="quantity" className="block text-sm font-medium text-gray-300 mb-2">
                Quantita da Vendere * (max: {maxQuantity})
              </label>
              <input
                id="quantity"
                type="number"
                step="any"
                min="0"
                max={maxQuantity}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          )}

          {/* Transaction Date */}
          <div>
            <label htmlFor="transactionDate" className="block text-sm font-medium text-gray-300 mb-2">
              Data Vendita *
            </label>
            <input
              id="transactionDate"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Price */}
          <div>
            <label htmlFor="pricePerUnit" className="block text-sm font-medium text-gray-300 mb-2">
              Prezzo di Vendita *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="pricePerUnit"
                type="number"
                step="0.01"
                min="0"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Fees */}
          <div>
            <label htmlFor="fees" className="block text-sm font-medium text-gray-300 mb-2">
              Commissioni Vendita
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="fees"
                type="number"
                step="0.01"
                min="0"
                value={fees}
                onChange={(e) => setFees(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* P&L Preview */}
          {pnl && (
            <div className="p-3 bg-[#0a0a0a] rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Valore Vendita:</span>
                <span className="text-white">{formatCurrency(pnl.sellValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Costo Acquisto:</span>
                <span className="text-white">{formatCurrency(pnl.costBasis)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Commissioni:</span>
                <span className="text-white">-{formatCurrency(feesNum)}</span>
              </div>
              <div className="flex justify-between text-sm font-medium border-t border-gray-800 pt-2">
                <span className="text-gray-300">Profitto/Perdita Netto:</span>
                <span className={`flex items-center gap-1 ${pnl.netPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {pnl.netPnl >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {pnl.netPnl >= 0 ? '+' : ''}{formatCurrency(pnl.netPnl)}
                  <span className="text-xs">({pnl.netPnl >= 0 ? '+' : ''}{pnl.pnlPercent.toFixed(2)}%)</span>
                </span>
              </div>
            </div>
          )}

          {/* Warning for full close */}
          {!isPartialSell && (
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-400">
                Stai chiudendo l'intera posizione. L'investimento sara segnato come "Chiuso".
              </p>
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
              className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-400 disabled:bg-red-500/50 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                isPartialSell ? 'Vendi Parziale' : 'Chiudi Posizione'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

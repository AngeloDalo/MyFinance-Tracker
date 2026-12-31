import React, { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import type { Investment, CreateTransactionData, TransactionType } from '../../types/investment';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTransactionData) => Promise<{ success: boolean; error?: string }>;
  investment: Investment | null;
  defaultType?: TransactionType;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  investment,
  defaultType = 'buy',
}) => {
  const [transactionType, setTransactionType] = useState<TransactionType>(defaultType);
  const [transactionDate, setTransactionDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [fees, setFees] = useState('0');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && investment) {
      const today = new Date().toISOString().split('T')[0];
      setTransactionType(defaultType);
      setTransactionDate(today);
      setQuantity('');
      setPricePerUnit(investment.current_price?.toString() || '');
      setFees('0');
      setNotes('');
      setError(null);
    }
  }, [isOpen, investment, defaultType]);

  const quantityNum = parseFloat(quantity) || 0;
  const priceNum = parseFloat(pricePerUnit) || 0;
  const feesNum = parseFloat(fees) || 0;
  const totalValue = quantityNum * priceNum;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!investment) {
      setError('Investimento non trovato');
      return;
    }

    if (!transactionDate) {
      setError('Seleziona la data della transazione');
      return;
    }

    if (quantityNum <= 0) {
      setError('Inserisci una quantita valida');
      return;
    }

    if (priceNum <= 0) {
      setError('Inserisci un prezzo valido');
      return;
    }

    if (feesNum < 0) {
      setError('Le commissioni non possono essere negative');
      return;
    }

    // Check sell quantity
    if (transactionType === 'sell' && quantityNum > (investment.total_quantity || 0)) {
      setError(`Non puoi vendere piu di ${investment.total_quantity} unita`);
      return;
    }

    setLoading(true);
    const result = await onSubmit({
      investment_id: investment.id,
      transaction_type: transactionType,
      transaction_date: transactionDate,
      quantity: quantityNum,
      price_per_unit: priceNum,
      fees: feesNum,
      notes: notes.trim() || undefined,
    });
    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Errore nella creazione');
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
          <h2 className="text-lg font-semibold text-white">Nuova Transazione</h2>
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
            <p className="text-xs text-gray-500 mt-1">
              Quantita attuale: {investment.total_quantity}
            </p>
          </div>

          {/* Transaction Type */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Tipo Transazione
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTransactionType('buy')}
                className={`px-4 py-3 rounded-lg font-medium transition-colors ${
                  transactionType === 'buy'
                    ? 'bg-emerald-500 text-black'
                    : 'bg-[#1a1a1a] border border-gray-700 text-gray-400 hover:border-gray-600'
                }`}
              >
                Acquisto
              </button>
              <button
                type="button"
                onClick={() => setTransactionType('sell')}
                className={`px-4 py-3 rounded-lg font-medium transition-colors ${
                  transactionType === 'sell'
                    ? 'bg-red-500 text-white'
                    : 'bg-[#1a1a1a] border border-gray-700 text-gray-400 hover:border-gray-600'
                }`}
              >
                Vendita
              </button>
            </div>
          </div>

          {/* Transaction Date */}
          <div>
            <label htmlFor="transactionDate" className="block text-sm font-medium text-gray-300 mb-2">
              Data *
            </label>
            <input
              id="transactionDate"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Quantity and Price */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="quantity" className="block text-sm font-medium text-gray-300 mb-2">
                Quantita *
              </label>
              <input
                id="quantity"
                type="number"
                step="any"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0"
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            <div>
              <label htmlFor="pricePerUnit" className="block text-sm font-medium text-gray-300 mb-2">
                Prezzo *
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
          </div>

          {/* Fees */}
          <div>
            <label htmlFor="fees" className="block text-sm font-medium text-gray-300 mb-2">
              Commissioni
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

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-300 mb-2">
              Note <span className="text-gray-500">(opzionale)</span>
            </label>
            <input
              id="notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="es. Acquisto programmato mensile"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Summary */}
          {totalValue > 0 && (
            <div className="p-3 bg-[#0a0a0a] rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Valore Transazione:</span>
                <span className="text-white">{formatCurrency(totalValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Commissioni:</span>
                <span className="text-white">{formatCurrency(feesNum)}</span>
              </div>
              <div className="flex justify-between text-sm font-medium border-t border-gray-800 pt-2">
                <span className="text-gray-300">Totale:</span>
                <span className={transactionType === 'buy' ? 'text-emerald-400' : 'text-red-400'}>
                  {transactionType === 'buy' ? '-' : '+'}{formatCurrency(totalValue + feesNum)}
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
              className={`flex-1 px-4 py-3 font-medium rounded-lg transition-colors flex items-center justify-center gap-2 ${
                transactionType === 'buy'
                  ? 'bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black'
                  : 'bg-red-500 hover:bg-red-400 disabled:bg-red-500/50 text-white'
              }`}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                transactionType === 'buy' ? 'Registra Acquisto' : 'Registra Vendita'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

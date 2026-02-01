import React, { useState, useEffect } from 'react';
import { X, Loader2, ChevronDown } from 'lucide-react';
import type {
  Investment,
  InvestmentCategory,
  CreateInvestmentData,
  UpdateInvestmentData,
} from '../../types/investment';
import { INVESTMENT_CATEGORIES, getCategoryIcon } from '../../types/investment';

interface InvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateInvestmentData) => Promise<{ success: boolean; error?: string }>;
  onUpdate?: (id: string, data: UpdateInvestmentData) => Promise<{ success: boolean; error?: string }>;
  investment?: Investment | null;
}

export const InvestmentModal: React.FC<InvestmentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onUpdate,
  investment,
}) => {
  // Form state
  const [assetName, setAssetName] = useState('');
  const [isinTicker, setIsinTicker] = useState('');
  const [category, setCategory] = useState<InvestmentCategory>('azioni');
  const [broker, setBroker] = useState('');
  const [notes, setNotes] = useState('');
  const [transactionDate, setTransactionDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [fees, setFees] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  const isEditing = !!investment;

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (investment) {
        // Editing mode - only basic info can be edited
        setAssetName(investment.asset_name);
        setIsinTicker(investment.isin_ticker);
        setCategory(investment.category);
        setBroker(investment.broker || '');
        setNotes(investment.notes || '');
        // Transaction fields not editable in edit mode
        setTransactionDate('');
        setQuantity('');
        setPricePerUnit('');
        setFees('');
      } else {
        // Create mode
        const today = new Date().toISOString().split('T')[0];
        setAssetName('');
        setIsinTicker('');
        setCategory('azioni');
        setBroker('');
        setNotes('');
        setTransactionDate(today);
        setQuantity('');
        setPricePerUnit('');
        setFees('0');
      }
      setError(null);
      setShowCategoryDropdown(false);
    }
  }, [isOpen, investment]);

  // Calculated values
  const quantityNum = parseFloat(quantity) || 0;
  const priceNum = parseFloat(pricePerUnit) || 0;
  const feesNum = parseFloat(fees) || 0;
  const totalValue = quantityNum * priceNum;
  const totalInvestment = totalValue + feesNum;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validations
    if (!assetName.trim()) {
      setError('Inserisci il nome dell\'asset');
      return;
    }

    if (!isinTicker.trim()) {
      setError('Inserisci il codice ISIN/Ticker');
      return;
    }

    if (isEditing) {
      // Update mode
      if (!onUpdate) return;

      setLoading(true);
      const result = await onUpdate(investment.id, {
        asset_name: assetName.trim(),
        isin_ticker: isinTicker.trim(),
        category,
        broker: broker.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setLoading(false);

      if (result.success) {
        onClose();
      } else {
        setError(result.error || 'Errore nell\'aggiornamento');
      }
    } else {
      // Create mode
      if (!transactionDate) {
        setError('Seleziona la data di acquisto');
        return;
      }

      if (quantityNum <= 0) {
        setError('Inserisci una quantità valida');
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

      setLoading(true);
      const result = await onSubmit({
        asset_name: assetName.trim(),
        isin_ticker: isinTicker.trim(),
        category,
        broker: broker.trim() || undefined,
        notes: notes.trim() || undefined,
        transaction_date: transactionDate,
        quantity: quantityNum,
        price_per_unit: priceNum,
        fees: feesNum,
      });
      setLoading(false);

      if (result.success) {
        onClose();
      } else {
        setError(result.error || 'Errore nella creazione');
      }
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Modifica Investimento' : 'Nuovo Investimento'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Asset Name */}
          <div>
            <label htmlFor="assetName" className="block text-sm font-medium text-gray-300 mb-2">
              Nome Asset *
            </label>
            <input
              id="assetName"
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="es. Apple Inc."
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* ISIN/Ticker */}
          <div>
            <label htmlFor="isinTicker" className="block text-sm font-medium text-gray-300 mb-2">
              ISIN/Ticker *
            </label>
            <input
              id="isinTicker"
              type="text"
              value={isinTicker}
              onChange={(e) => setIsinTicker(e.target.value.toUpperCase())}
              placeholder="es. AAPL"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors uppercase"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Categoria *
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <span>{getCategoryIcon(category)}</span>
                  <span>{INVESTMENT_CATEGORIES.find(c => c.value === category)?.label}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
              </button>

              {showCategoryDropdown && (
                <div className="absolute z-20 w-full mt-1 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl overflow-hidden">
                  <div className="max-h-60 overflow-y-auto">
                    {INVESTMENT_CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => {
                          setCategory(cat.value);
                          setShowCategoryDropdown(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left flex items-center gap-2 hover:bg-emerald-500/10 transition-colors ${
                          category === cat.value ? 'bg-emerald-500/20 text-emerald-400' : 'text-white'
                        }`}
                      >
                        <span className="text-lg">{cat.icon}</span>
                        <span className="text-sm">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Broker */}
          <div>
            <label htmlFor="broker" className="block text-sm font-medium text-gray-300 mb-2">
              Broker/Piattaforma <span className="text-gray-500">(opzionale)</span>
            </label>
            <input
              id="broker"
              type="text"
              value={broker}
              onChange={(e) => setBroker(e.target.value)}
              placeholder="es. Degiro, eToro, Fineco"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Transaction details - only for new investments */}
          {!isEditing && (
            <>
              <div className="border-t border-gray-800 pt-4 mt-4">
                <h3 className="text-sm font-medium text-gray-300 mb-4">Dettagli Acquisto</h3>

                {/* Transaction Date */}
                <div className="mb-4">
                  <label htmlFor="transactionDate" className="block text-sm font-medium text-gray-300 mb-2">
                    Data Acquisto *
                  </label>
                  <input
                    id="transactionDate"
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>

                {/* Quantity and Price - side by side */}
                <div className="grid grid-cols-2 gap-4 mb-4">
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
                      Prezzo Unitario *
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
                <div className="mb-4">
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

                {/* Summary */}
                {totalValue > 0 && (
                  <div className="p-3 bg-[#0a0a0a] rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Valore Posizione:</span>
                      <span className="text-white">{formatCurrency(totalValue)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Commissioni:</span>
                      <span className="text-white">{formatCurrency(feesNum)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium border-t border-gray-800 pt-2">
                      <span className="text-gray-300">Investimento Totale:</span>
                      <span className="text-emerald-400">{formatCurrency(totalInvestment)}</span>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-300 mb-2">
              Note <span className="text-gray-500">(opzionale)</span>
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Annotazioni personali..."
              rows={2}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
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
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvataggio...
                </>
              ) : isEditing ? (
                'Salva Modifiche'
              ) : (
                'Aggiungi Investimento'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Click outside to close dropdown */}
      {showCategoryDropdown && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => setShowCategoryDropdown(false)}
        />
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { X, Loader2, DollarSign, Calendar, Percent, Building2 } from 'lucide-react';
import type { Investment, CreateDividendData } from '../../types/investment';
import type { Bank } from '../../types/bank';

interface AddDividendModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateDividendData) => Promise<{ success: boolean; error?: string }>;
  investment: Investment | null;
  banks: Bank[];
}

export const AddDividendModal: React.FC<AddDividendModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  investment,
  banks,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [grossAmount, setGrossAmount] = useState('');
  const [taxWithheld, setTaxWithheld] = useState('');
  const [taxPercent, setTaxPercent] = useState('26'); // Default Italian tax rate
  const [bankId, setBankId] = useState('');
  const [notes, setNotes] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setPaymentDate(new Date().toISOString().split('T')[0]);
      setGrossAmount('');
      setTaxWithheld('');
      setTaxPercent('26');
      setBankId('');
      setNotes('');
      setError(null);
    }
  }, [isOpen]);

  // Calculate tax when gross amount or percent changes
  useEffect(() => {
    const gross = parseFloat(grossAmount) || 0;
    const percent = parseFloat(taxPercent) || 0;
    if (gross > 0 && percent > 0) {
      setTaxWithheld((gross * percent / 100).toFixed(2));
    }
  }, [grossAmount, taxPercent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!investment) return;

    const gross = parseFloat(grossAmount);
    const tax = parseFloat(taxWithheld) || 0;

    if (isNaN(gross) || gross <= 0) {
      setError('Inserisci un importo lordo valido');
      return;
    }

    if (tax < 0) {
      setError('La ritenuta non può essere negativa');
      return;
    }

    if (tax > gross) {
      setError('La ritenuta non può superare l\'importo lordo');
      return;
    }

    setLoading(true);
    setError(null);

    const result = await onSubmit({
      investment_id: investment.id,
      payment_date: paymentDate,
      gross_amount: gross,
      tax_withheld: tax,
      bank_id: bankId || undefined,
      notes: notes || undefined,
    });

    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Errore nell\'aggiunta del dividendo');
    }
  };

  const netAmount = (parseFloat(grossAmount) || 0) - (parseFloat(taxWithheld) || 0);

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

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800 sticky top-0 bg-[#111]">
          <div>
            <h2 className="text-lg font-semibold text-white">Aggiungi Dividendo</h2>
            <p className="text-sm text-gray-400">{investment.asset_name}</p>
          </div>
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
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {/* Payment Date */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Data Pagamento *
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Gross Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Importo Lordo (EUR) *
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="number"
                value={grossAmount}
                onChange={(e) => setGrossAmount(e.target.value)}
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Tax */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Aliquota %
              </label>
              <div className="relative">
                <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="number"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(e.target.value)}
                  step="0.1"
                  min="0"
                  max="100"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Ritenuta (EUR)
              </label>
              <input
                type="number"
                value={taxWithheld}
                onChange={(e) => setTaxWithheld(e.target.value)}
                step="0.01"
                min="0"
                placeholder="0.00"
                className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Net Amount Preview */}
          {parseFloat(grossAmount) > 0 && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Netto</span>
                <span className="text-lg font-semibold text-emerald-400">
                  {formatCurrency(netAmount)}
                </span>
              </div>
            </div>
          )}

          {/* Bank Selection (optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Accredita su Conto
            </label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <select
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors appearance-none"
              >
                <option value="">Nessun conto</option>
                {banks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Note
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Note opzionali..."
              className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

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
                'Aggiungi'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { X, Loader2, ArrowRight } from 'lucide-react';
import type { Bank, CreateTransferData } from '../../types/bank';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTransferData) => Promise<{ success: boolean; error?: string }>;
  banks: Bank[];
}

export const TransferModal: React.FC<TransferModalProps> = ({ isOpen, onClose, onSubmit, banks }) => {
  const [fromBankId, setFromBankId] = useState('');
  const [toBankId, setToBankId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter only active banks
  const activeBanks = banks.filter(b => !b.is_archived);

  // Get selected banks
  const fromBank = activeBanks.find(b => b.id === fromBankId);
  const toBank = activeBanks.find(b => b.id === toBankId);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setFromBankId('');
      setToBankId('');
      setAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setReason('');
      setError(null);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fromBankId) {
      setError('Seleziona la banca di origine');
      return;
    }

    if (!toBankId) {
      setError('Seleziona la banca di destinazione');
      return;
    }

    if (fromBankId === toBankId) {
      setError('Le banche di origine e destinazione devono essere diverse');
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Inserisci un importo valido');
      return;
    }

    if (fromBank && amountNum > fromBank.balance) {
      setError(`Saldo insufficiente. Disponibile: € ${fromBank.balance.toLocaleString('it-IT', { minimumFractionDigits: 2 })}`);
      return;
    }

    if (!date) {
      setError('Seleziona una data');
      return;
    }

    setLoading(true);

    const result = await onSubmit({
      from_bank_id: fromBankId,
      to_bank_id: toBankId,
      amount: amountNum,
      date,
      reason: reason.trim() || undefined,
    });

    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Si è verificato un errore');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Trasferisci Denaro</h2>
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

          {activeBanks.length < 2 ? (
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-sm text-center">
              Devi avere almeno 2 banche attive per effettuare un trasferimento
            </div>
          ) : (
            <>
              {/* Transfer Preview */}
              <div className="flex items-center justify-center gap-4 py-4">
                <div className="text-center">
                  <div className="w-16 h-16 bg-[#1a1a1a] border border-gray-700 rounded-xl flex items-center justify-center text-2xl mb-2">
                    {fromBank?.icon || '?'}
                  </div>
                  <p className="text-xs text-gray-400 max-w-[80px] truncate">
                    {fromBank?.name || 'Origine'}
                  </p>
                </div>
                <ArrowRight className="w-6 h-6 text-emerald-500" />
                <div className="text-center">
                  <div className="w-16 h-16 bg-[#1a1a1a] border border-gray-700 rounded-xl flex items-center justify-center text-2xl mb-2">
                    {toBank?.icon || '?'}
                  </div>
                  <p className="text-xs text-gray-400 max-w-[80px] truncate">
                    {toBank?.name || 'Destinazione'}
                  </p>
                </div>
              </div>

              {/* From Bank */}
              <div>
                <label htmlFor="fromBank" className="block text-sm font-medium text-gray-300 mb-2">
                  Da *
                </label>
                <select
                  id="fromBank"
                  value={fromBankId}
                  onChange={(e) => setFromBankId(e.target.value)}
                  className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value="">Seleziona banca di origine</option>
                  {activeBanks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.icon} {bank.name} - € {bank.balance.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                    </option>
                  ))}
                </select>
              </div>

              {/* To Bank */}
              <div>
                <label htmlFor="toBank" className="block text-sm font-medium text-gray-300 mb-2">
                  A *
                </label>
                <select
                  id="toBank"
                  value={toBankId}
                  onChange={(e) => setToBankId(e.target.value)}
                  className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value="">Seleziona banca di destinazione</option>
                  {activeBanks
                    .filter((bank) => bank.id !== fromBankId)
                    .map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.icon} {bank.name} - € {bank.balance.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                      </option>
                    ))}
                </select>
              </div>

              {/* Amount */}
              <div>
                <label htmlFor="amount" className="block text-sm font-medium text-gray-300 mb-2">
                  Importo *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
                  <input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    onWheel={(e) => (e.target as HTMLInputElement).blur()}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
                {fromBank && (
                  <p className="mt-1 text-xs text-gray-500">
                    Disponibile: € {fromBank.balance.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                  </p>
                )}
              </div>

              {/* Date */}
              <div>
                <label htmlFor="date" className="block text-sm font-medium text-gray-300 mb-2">
                  Data *
                </label>
                <input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              {/* Reason */}
              <div>
                <label htmlFor="reason" className="block text-sm font-medium text-gray-300 mb-2">
                  Motivo <span className="text-gray-500">(opzionale)</span>
                </label>
                <input
                  id="reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="es. Risparmio mensile"
                  className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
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
                      Trasferimento...
                    </>
                  ) : (
                    'Trasferisci'
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

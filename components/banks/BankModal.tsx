import React, { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import type { Bank, CreateBankData, BANK_ICONS } from '../../types/bank';

const ICONS = ['🏦', '💳', '💰', '🏧', '💵', '💶', '🪙', '📊', '🔵', '🟢', '🟡', '🔴', '🟣', '⚫', '🟠', '⬛'];

interface BankModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateBankData) => Promise<{ success: boolean; error?: string }>;
  bank?: Bank | null; // If provided, we're editing
}

export const BankModal: React.FC<BankModalProps> = ({ isOpen, onClose, onSubmit, bank }) => {
  const [name, setName] = useState('');
  const [iban, setIban] = useState('');
  const [balance, setBalance] = useState('');
  const [icon, setIcon] = useState('🏦');
  const [minBalanceAlert, setMinBalanceAlert] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!bank;

  // Reset form when modal opens/closes or bank changes
  useEffect(() => {
    if (isOpen) {
      if (bank) {
        setName(bank.name);
        setIban(bank.iban || '');
        setBalance(bank.balance.toString());
        setIcon(bank.icon);
        setMinBalanceAlert(bank.min_balance_alert?.toString() || '');
      } else {
        setName('');
        setIban('');
        setBalance('');
        setIcon('🏦');
        setMinBalanceAlert('');
      }
      setError(null);
    }
  }, [isOpen, bank]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Inserisci il nome della banca');
      return;
    }

    const balanceNum = parseFloat(balance);
    if (isNaN(balanceNum)) {
      setError('Inserisci un saldo valido');
      return;
    }

    setLoading(true);

    const data: CreateBankData = {
      name: name.trim(),
      iban: iban.trim() || undefined,
      balance: balanceNum,
      icon,
      min_balance_alert: minBalanceAlert ? parseFloat(minBalanceAlert) : undefined,
    };

    const result = await onSubmit(data);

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
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Modifica Banca' : 'Nuova Banca'}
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

          {/* Icon Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Icona
            </label>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  className={`w-10 h-10 text-xl rounded-lg flex items-center justify-center transition-colors ${
                    icon === emoji
                      ? 'bg-emerald-500/20 border-2 border-emerald-500'
                      : 'bg-[#1a1a1a] border border-gray-700 hover:border-gray-600'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
              Nome Banca *
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="es. Conto Principale"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* IBAN */}
          <div>
            <label htmlFor="iban" className="block text-sm font-medium text-gray-300 mb-2">
              IBAN <span className="text-gray-500">(opzionale)</span>
            </label>
            <input
              id="iban"
              type="text"
              value={iban}
              onChange={(e) => setIban(e.target.value.toUpperCase())}
              placeholder="IT00X0000000000000000000000"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors font-mono text-sm"
            />
          </div>

          {/* Balance */}
          <div>
            <label htmlFor="balance" className="block text-sm font-medium text-gray-300 mb-2">
              {isEditing ? 'Saldo Attuale' : 'Saldo Iniziale'} *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="balance"
                type="number"
                step="0.01"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Min Balance Alert */}
          <div>
            <label htmlFor="minAlert" className="block text-sm font-medium text-gray-300 mb-2">
              Alert Saldo Minimo <span className="text-gray-500">(opzionale)</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="minAlert"
                type="number"
                step="0.01"
                value={minBalanceAlert}
                onChange={(e) => setMinBalanceAlert(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="100.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Riceverai un avviso quando il saldo scende sotto questa soglia
            </p>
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
                'Crea Banca'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

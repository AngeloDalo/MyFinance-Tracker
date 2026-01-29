import React, { useState } from 'react';
import { X, AlertTriangle, Loader2, Trash2 } from 'lucide-react';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<{ error: Error | null }>;
}

const CONFIRMATION_TEXT = 'ELIMINA';

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [confirmationInput, setConfirmationInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConfirmationValid = confirmationInput === CONFIRMATION_TEXT;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isConfirmationValid) {
      setError(`Digita "${CONFIRMATION_TEXT}" per confermare`);
      return;
    }

    setError(null);
    setLoading(true);

    const result = await onConfirm();

    if (result.error) {
      setLoading(false);
      setError(result.error.message || 'Errore durante l\'eliminazione dell\'account');
    }
    // If successful, the user will be logged out automatically
  };

  const handleClose = () => {
    setConfirmationInput('');
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative bg-[#111] border border-red-500/30 rounded-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
            <h2 className="text-lg font-semibold text-red-400">Elimina Account</h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Warning */}
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
            <p className="text-red-400 text-sm font-medium mb-2">
              Attenzione: questa azione e irreversibile!
            </p>
            <p className="text-gray-400 text-sm">
              L'eliminazione dell'account comportera la cancellazione permanente di tutti i tuoi dati:
            </p>
            <ul className="mt-2 text-sm text-gray-400 list-disc list-inside space-y-1">
              <li>Profilo e impostazioni</li>
              <li>Conti bancari e trasferimenti</li>
              <li>Entrate e uscite registrate</li>
              <li>Altre attivita</li>
              <li>Storico patrimonio netto</li>
            </ul>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Confirmation Input */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Digita <span className="text-red-400 font-bold">{CONFIRMATION_TEXT}</span> per confermare
            </label>
            <input
              type="text"
              value={confirmationInput}
              onChange={(e) => setConfirmationInput(e.target.value.toUpperCase())}
              placeholder={CONFIRMATION_TEXT}
              className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:border-red-500 transition-colors uppercase tracking-wider"
              autoComplete="off"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={loading || !isConfirmationValid}
              className="flex-1 px-4 py-2.5 bg-red-500 hover:bg-red-400 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Eliminazione...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Elimina Account
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { X, Plus, Pencil, Trash2, Loader2, TrendingUp, TrendingDown, Calendar, Check, XCircle } from 'lucide-react';
import { askConfirm, showMessage } from '../../lib/dialog';
import type { Investment, InvestmentTransaction } from '../../types/investment';
import { getCategoryIcon } from '../../types/investment';

interface TransactionsListModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTransaction: () => void;
  onUpdateTransaction: (
    transactionId: string,
    data: {
      transaction_date?: string;
      quantity?: number;
      price_per_unit?: number;
      fees?: number;
      notes?: string;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteTransaction: (transactionId: string) => Promise<{ success: boolean; error?: string }>;
  investment: (Investment & { transactions?: InvestmentTransaction[] }) | null;
}

export const TransactionsListModal: React.FC<TransactionsListModalProps> = ({
  isOpen,
  onClose,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  investment,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    transaction_date: string;
    quantity: string;
    price_per_unit: string;
    fees: string;
    notes: string;
  }>({
    transaction_date: '',
    quantity: '',
    price_per_unit: '',
    fees: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !investment) return null;

  const transactions = (investment.transactions || []).sort(
    (a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
  );

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const startEditing = (tx: InvestmentTransaction) => {
    setEditingId(tx.id);
    setEditForm({
      transaction_date: tx.transaction_date,
      quantity: tx.quantity.toString(),
      price_per_unit: tx.price_per_unit.toString(),
      fees: tx.fees.toString(),
      notes: tx.notes || '',
    });
    setError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({
      transaction_date: '',
      quantity: '',
      price_per_unit: '',
      fees: '',
      notes: '',
    });
    setError(null);
  };

  const handleSave = async () => {
    if (!editingId) return;

    const quantity = parseFloat(editForm.quantity);
    const pricePerUnit = parseFloat(editForm.price_per_unit);
    const fees = parseFloat(editForm.fees);

    if (isNaN(quantity) || quantity <= 0) {
      setError('Inserisci una quantita valida');
      return;
    }
    if (isNaN(pricePerUnit) || pricePerUnit <= 0) {
      setError('Inserisci un prezzo valido');
      return;
    }
    if (isNaN(fees) || fees < 0) {
      setError('Inserisci commissioni valide');
      return;
    }

    setSaving(true);
    const result = await onUpdateTransaction(editingId, {
      transaction_date: editForm.transaction_date,
      quantity,
      price_per_unit: pricePerUnit,
      fees,
      notes: editForm.notes,
    });
    setSaving(false);

    if (result.success) {
      cancelEditing();
    } else {
      setError(result.error || 'Errore nel salvataggio');
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await askConfirm('Sei sicuro di voler eliminare questa transazione?'))) return;

    setDeletingId(id);
    const result = await onDeleteTransaction(id);
    setDeletingId(null);

    if (!result.success) {
      void showMessage(result.error || 'Errore nell\'eliminazione');
    }
  };

  // Calculate totals
  const totalBought = transactions
    .filter(t => t.transaction_type === 'buy')
    .reduce((sum, t) => sum + t.quantity, 0);
  const totalSold = transactions
    .filter(t => t.transaction_type === 'sell')
    .reduce((sum, t) => sum + t.quantity, 0);
  const totalFees = transactions.reduce((sum, t) => sum + t.fees, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{getCategoryIcon(investment.category)}</span>
            <div>
              <h2 className="text-lg font-semibold text-white">{investment.asset_name}</h2>
              <p className="text-sm text-gray-400">{investment.isin_ticker}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 p-4 border-b border-gray-800 bg-[#0a0a0a]">
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Acquistato</p>
            <p className="text-sm font-medium text-emerald-400">{totalBought.toFixed(4)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Venduto</p>
            <p className="text-sm font-medium text-red-400">{totalSold.toFixed(4)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Commissioni</p>
            <p className="text-sm font-medium text-white">{formatCurrency(totalFees)}</p>
          </div>
        </div>

        {/* Add Transaction Button */}
        <div className="p-4 border-b border-gray-800">
          <button
            onClick={onAddTransaction}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nuova Transazione
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Transactions List */}
        <div className="flex-1 overflow-y-auto">
          {transactions.length === 0 ? (
            <div className="p-8 text-center">
              <Calendar className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">Nessuna transazione registrata.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-800">
              {transactions.map((tx) => {
                const isBuy = tx.transaction_type === 'buy';
                const isEditing = editingId === tx.id;

                return (
                  <div key={tx.id} className="p-4 hover:bg-gray-800/30 transition-colors">
                    {isEditing ? (
                      /* Edit Mode */
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Data</label>
                            <input
                              type="date"
                              value={editForm.transaction_date}
                              onChange={(e) => setEditForm({ ...editForm, transaction_date: e.target.value })}
                              className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Quantita</label>
                            <input
                              type="number"
                              step="any"
                              value={editForm.quantity}
                              onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                              className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Prezzo</label>
                            <input
                              type="number"
                              step="0.01"
                              value={editForm.price_per_unit}
                              onChange={(e) => setEditForm({ ...editForm, price_per_unit: e.target.value })}
                              className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Commissioni</label>
                            <input
                              type="number"
                              step="0.01"
                              value={editForm.fees}
                              onChange={(e) => setEditForm({ ...editForm, fees: e.target.value })}
                              className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Note</label>
                          <input
                            type="text"
                            value={editForm.notes}
                            onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                            placeholder="Opzionale"
                            className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={cancelEditing}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            Annulla
                          </button>
                          <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black text-sm font-medium rounded-lg transition-colors"
                          >
                            {saving ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Check className="w-4 h-4" />
                                Salva
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* View Mode */
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${isBuy ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
                            {isBuy ? (
                              <TrendingUp className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <TrendingDown className="w-4 h-4 text-red-400" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`text-sm font-medium ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>
                                {isBuy ? 'Acquisto' : 'Vendita'}
                              </span>
                              <span className="text-xs text-gray-500">
                                {formatDate(tx.transaction_date)}
                              </span>
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {tx.quantity} x {formatCurrency(tx.price_per_unit)}
                              {tx.fees > 0 && ` + ${formatCurrency(tx.fees)} comm.`}
                            </p>
                            {tx.notes && (
                              <p className="text-xs text-gray-500 mt-1">{tx.notes}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right mr-2">
                            <p className={`text-sm font-medium ${isBuy ? 'text-white' : 'text-emerald-400'}`}>
                              {isBuy ? '-' : '+'}{formatCurrency(tx.total_value)}
                            </p>
                          </div>
                          <button
                            onClick={() => startEditing(tx)}
                            className="p-1.5 text-gray-400 hover:text-white transition-colors"
                            title="Modifica"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            disabled={deletingId === tx.id}
                            className="p-1.5 text-gray-400 hover:text-red-400 transition-colors disabled:opacity-50"
                            title="Elimina"
                          >
                            {deletingId === tx.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-800 bg-[#0a0a0a]">
          <p className="text-xs text-gray-500 text-center">
            {transactions.length} transazion{transactions.length === 1 ? 'e' : 'i'} totali
          </p>
        </div>
      </div>
    </div>
  );
};

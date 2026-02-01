import React, { useState } from 'react';
import { X, Loader2, Trash2, Plus, Coins, Calendar, TrendingUp } from 'lucide-react';
import type { Investment, InvestmentDividend } from '../../types/investment';

interface DividendsListModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDividend: () => void;
  onDeleteDividend: (dividendId: string) => Promise<{ success: boolean; error?: string }>;
  investment: Investment & { dividends?: InvestmentDividend[] } | null;
}

export const DividendsListModal: React.FC<DividendsListModalProps> = ({
  isOpen,
  onClose,
  onAddDividend,
  onDeleteDividend,
  investment,
}) => {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (dividendId: string) => {
    setDeletingId(dividendId);
    await onDeleteDividend(dividendId);
    setDeletingId(null);
  };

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

  if (!isOpen || !investment) return null;

  const dividends = investment.dividends || [];
  const totalGross = dividends.reduce((sum, d) => sum + d.gross_amount, 0);
  const totalNet = dividends.reduce((sum, d) => sum + d.net_amount, 0);
  const totalTax = dividends.reduce((sum, d) => sum + d.tax_withheld, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div>
            <h2 className="text-lg font-semibold text-white">Dividendi</h2>
            <p className="text-sm text-gray-400">{investment.asset_name} ({investment.isin_ticker})</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-3 p-4 border-b border-gray-800">
          <div className="p-3 bg-[#0a0a0a] rounded-lg text-center">
            <p className="text-xs text-gray-500 mb-1">Totale Lordo</p>
            <p className="text-lg font-semibold text-white">{formatCurrency(totalGross)}</p>
          </div>
          <div className="p-3 bg-[#0a0a0a] rounded-lg text-center">
            <p className="text-xs text-gray-500 mb-1">Ritenute</p>
            <p className="text-lg font-semibold text-red-400">-{formatCurrency(totalTax)}</p>
          </div>
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
            <p className="text-xs text-emerald-400/80 mb-1">Totale Netto</p>
            <p className="text-lg font-semibold text-emerald-400">{formatCurrency(totalNet)}</p>
          </div>
        </div>

        {/* Dividends List */}
        <div className="flex-1 overflow-y-auto p-4">
          {dividends.length === 0 ? (
            <div className="text-center py-8">
              <Coins className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 mb-4">Nessun dividendo registrato</p>
              <button
                onClick={onAddDividend}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Aggiungi Dividendo
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {dividends.map((dividend) => (
                <div
                  key={dividend.id}
                  className="p-4 bg-[#0a0a0a] rounded-lg border border-gray-800 hover:border-gray-700 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Calendar className="w-4 h-4 text-gray-500" />
                        <span className="text-white font-medium">
                          {formatDate(dividend.payment_date)}
                        </span>
                        {dividend.ex_dividend_date && (
                          <span className="text-xs text-gray-500">
                            (ex: {formatDate(dividend.ex_dividend_date)})
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Lordo</p>
                          <p className="text-white">{formatCurrency(dividend.gross_amount)}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Ritenuta</p>
                          <p className="text-red-400">-{formatCurrency(dividend.tax_withheld)}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Netto</p>
                          <p className="text-emerald-400 font-medium">{formatCurrency(dividend.net_amount)}</p>
                        </div>
                      </div>

                      {dividend.notes && (
                        <p className="text-xs text-gray-500 mt-2">{dividend.notes}</p>
                      )}
                    </div>

                    <button
                      onClick={() => handleDelete(dividend.id)}
                      disabled={deletingId === dividend.id}
                      className="p-2 text-gray-400 hover:text-red-400 transition-colors disabled:opacity-50"
                      title="Elimina"
                    >
                      {deletingId === dividend.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-4 border-t border-gray-800">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
          >
            Chiudi
          </button>
          <button
            onClick={onAddDividend}
            className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Aggiungi Dividendo
          </button>
        </div>
      </div>
    </div>
  );
};

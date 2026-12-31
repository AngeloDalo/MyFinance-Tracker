import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Loader2, Check, AlertTriangle, Calendar, ChevronDown, Undo2, Info } from 'lucide-react';
import { askConfirm } from '../../lib/dialog';
import type { Loan, LoanPayment, MarkPaymentPaidData } from '../../types/loan';
import type { Bank } from '../../types/bank';

interface PaymentScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: Loan | null;
  banks: Bank[];
  onMarkPaid: (data: MarkPaymentPaidData) => Promise<{ success: boolean; error?: string }>;
  onUnmarkPaid: (paymentId: string) => Promise<{ success: boolean; error?: string }>;
}

export const PaymentScheduleModal: React.FC<PaymentScheduleModalProps> = ({
  isOpen,
  onClose,
  loan,
  banks,
  onMarkPaid,
  onUnmarkPaid,
}) => {
  const [selectedPayment, setSelectedPayment] = useState<LoanPayment | null>(null);
  const [paidDate, setPaidDate] = useState('');
  const [bankId, setBankId] = useState<string>('');
  const [showBankDropdown, setShowBankDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bankDropdownRef = useRef<HTMLDivElement>(null);

  // Get active banks only
  const activeBanks = banks.filter(b => !b.is_archived);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(event.target as Node)) {
        setShowBankDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedPayment(null);
      setPaidDate(new Date().toISOString().split('T')[0]);
      setBankId('');
      setError(null);
    }
  }, [isOpen]);

  const handleSelectPayment = (payment: LoanPayment) => {
    if (payment.is_paid) return;
    setSelectedPayment(payment);
    setPaidDate(payment.due_date);
    setBankId('');
    setError(null);
  };

  // Calculate how many unpaid payments will be paid (all previous + selected)
  const paymentsToPay = useMemo(() => {
    if (!selectedPayment || !loan) return [];
    const payments = loan.payments || [];
    return payments.filter(
      p => !p.is_paid && p.installment_number <= selectedPayment.installment_number
    );
  }, [selectedPayment, loan]);

  const totalToPay = useMemo(() => {
    return paymentsToPay.reduce((sum, p) => sum + p.amount, 0);
  }, [paymentsToPay]);

  const handleMarkPaid = async () => {
    if (!selectedPayment) return;

    if (!paidDate) {
      setError('Seleziona la data di pagamento');
      return;
    }

    setLoading(true);
    setError(null);

    const result = await onMarkPaid({
      payment_id: selectedPayment.id,
      paid_date: paidDate,
      bank_id: bankId || null,
    });

    setLoading(false);

    if (result.success) {
      setSelectedPayment(null);
    } else {
      setError(result.error || 'Errore nel pagamento');
    }
  };

  const handleUnmarkPaid = async (payment: LoanPayment) => {
    if (!payment.is_paid) return;

    if (!(await askConfirm(`Vuoi annullare il pagamento della rata N. ${payment.installment_number}?`))) {
      return;
    }

    setLoading(true);
    setError(null);

    const result = await onUnmarkPaid(payment.id);

    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Errore nell\'annullamento');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const isOverdue = (payment: LoanPayment) => {
    if (payment.is_paid) return false;
    const today = new Date().toISOString().split('T')[0];
    return payment.due_date < today;
  };

  const isDueSoon = (payment: LoanPayment) => {
    if (payment.is_paid) return false;
    const today = new Date();
    const dueDate = new Date(payment.due_date);
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilDue >= 0 && daysUntilDue <= 7;
  };

  const selectedBank = activeBanks.find(b => b.id === bankId);

  if (!isOpen || !loan) return null;

  const payments = loan.payments || [];
  const paidCount = payments.filter(p => p.is_paid).length;
  const totalPaid = payments.filter(p => p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  const totalRemaining = payments.filter(p => !p.is_paid).reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Piano di Ammortamento
            </h2>
            <p className="text-sm text-gray-400">
              {loan.institution} - {loan.purpose}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 p-4 border-b border-gray-800">
          <div className="bg-[#1a1a1a] rounded-lg p-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Rate Pagate</p>
            <p className="text-lg font-semibold text-white">
              {paidCount} / {payments.length}
            </p>
          </div>
          <div className="bg-[#1a1a1a] rounded-lg p-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Totale Pagato</p>
            <p className="text-lg font-semibold text-emerald-400">
              {formatCurrency(totalPaid)}
            </p>
          </div>
          <div className="bg-[#1a1a1a] rounded-lg p-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Debito Residuo</p>
            <p className="text-lg font-semibold text-blue-400">
              {formatCurrency(totalRemaining)}
            </p>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Payment Form (if a payment is selected) */}
        {selectedPayment && (
          <div className="mx-4 mt-4 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
            <h3 className="text-sm font-semibold text-blue-400 mb-3">
              Registra Pagamento - Rata N. {selectedPayment.installment_number}
            </h3>

            {/* Warning if paying multiple installments */}
            {paymentsToPay.length > 1 && (
              <div className="mb-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex items-start gap-2">
                <Info className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="text-yellow-400 font-medium">
                    Verranno pagate {paymentsToPay.length} rate
                  </p>
                  <p className="text-yellow-400/80 text-xs mt-1">
                    Rate N. {paymentsToPay.map(p => p.installment_number).join(', ')} - Totale: {formatCurrency(totalToPay)}
                  </p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Data Pagamento</label>
                <input
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              <div className="relative" ref={bankDropdownRef}>
                <label className="block text-xs text-gray-400 mb-1">Banca (opzionale)</label>
                <button
                  type="button"
                  onClick={() => setShowBankDropdown(!showBankDropdown)}
                  className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500 transition-colors flex items-center justify-between"
                >
                  <span className={selectedBank ? 'text-white' : 'text-gray-500'}>
                    {selectedBank ? `${selectedBank.icon} ${selectedBank.name}` : 'Seleziona banca'}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showBankDropdown ? 'rotate-180' : ''}`} />
                </button>

                {showBankDropdown && (
                  <div className="absolute z-20 w-full mt-1 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl overflow-hidden">
                    <div className="max-h-40 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setBankId('');
                          setShowBankDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-sm hover:bg-blue-500/10 transition-colors ${
                          !bankId ? 'bg-blue-500/20 text-blue-400' : 'text-gray-400'
                        }`}
                      >
                        Nessuna banca
                      </button>
                      {activeBanks.map((bank) => (
                        <button
                          key={bank.id}
                          type="button"
                          onClick={() => {
                            setBankId(bank.id);
                            setShowBankDropdown(false);
                          }}
                          className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-blue-500/10 transition-colors ${
                            bankId === bank.id ? 'bg-blue-500/20 text-blue-400' : 'text-white'
                          }`}
                        >
                          <span>{bank.icon}</span>
                          <span className="text-sm">{bank.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="flex-1 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleMarkPaid}
                disabled={loading}
                className="flex-1 px-3 py-2 bg-blue-500 hover:bg-blue-400 disabled:bg-blue-500/50 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-1"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Registra Pagamento
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="flex-1 overflow-y-auto p-4">
          <table className="w-full">
            <thead className="sticky top-0 bg-[#111]">
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wider">
                <th className="pb-3 pr-2">N.</th>
                <th className="pb-3 px-2">Scadenza</th>
                <th className="pb-3 px-2 text-right">Rata</th>
                <th className="pb-3 px-2 text-right">Interessi</th>
                <th className="pb-3 px-2 text-right">Capitale</th>
                <th className="pb-3 px-2 text-center">Stato</th>
                <th className="pb-3 pl-2 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {payments.map((payment) => {
                const overdue = isOverdue(payment);
                const dueSoon = isDueSoon(payment);

                return (
                  <tr
                    key={payment.id}
                    className={`${
                      payment.is_paid
                        ? 'bg-emerald-500/5'
                        : overdue
                        ? 'bg-red-500/10'
                        : dueSoon
                        ? 'bg-yellow-500/10'
                        : ''
                    } hover:bg-gray-800/50 transition-colors`}
                  >
                    <td className="py-3 pr-2 text-sm font-medium text-white">
                      {payment.installment_number}
                    </td>
                    <td className="py-3 px-2 text-sm text-gray-300">
                      <div className="flex items-center gap-1">
                        {overdue && <AlertTriangle className="w-3 h-3 text-red-400" />}
                        {dueSoon && !overdue && <Calendar className="w-3 h-3 text-yellow-400" />}
                        {formatDate(payment.due_date)}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-sm text-white text-right font-medium">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="py-3 px-2 text-sm text-gray-400 text-right">
                      {formatCurrency(payment.interest_amount)}
                    </td>
                    <td className="py-3 px-2 text-sm text-gray-400 text-right">
                      {formatCurrency(payment.capital_amount)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {payment.is_paid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded-full">
                          <Check className="w-3 h-3" />
                          Pagato
                        </span>
                      ) : overdue ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/20 text-red-400 text-xs rounded-full">
                          <AlertTriangle className="w-3 h-3" />
                          Scaduto
                        </span>
                      ) : dueSoon ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs rounded-full">
                          <Calendar className="w-3 h-3" />
                          In scadenza
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 bg-gray-500/20 text-gray-400 text-xs rounded-full">
                          Da pagare
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right">
                      {payment.is_paid ? (
                        <button
                          onClick={() => handleUnmarkPaid(payment)}
                          disabled={loading}
                          className="p-1.5 text-gray-400 hover:text-yellow-400 hover:bg-yellow-500/10 rounded-lg transition-colors"
                          title="Annulla pagamento"
                        >
                          <Undo2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSelectPayment(payment)}
                          disabled={loading || selectedPayment?.id === payment.id}
                          className="px-3 py-1.5 bg-blue-500 hover:bg-blue-400 disabled:bg-blue-500/50 text-white text-xs font-medium rounded-lg transition-colors"
                        >
                          Paga
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

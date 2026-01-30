import React, { useState, useMemo } from 'react';
import {
  Plus,
  CreditCard,
  Calendar,
  AlertTriangle,
  TrendingDown,
  MoreVertical,
  Edit2,
  Trash2,
  FileText,
  Check,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useLoans } from '../hooks/useLoans';
import { useBanks } from '../hooks/useBanks';
import { LoanModal } from '../components/loans/LoanModal';
import { PaymentScheduleModal } from '../components/loans/PaymentScheduleModal';
import { getLoanPurposeIcon } from '../types/loan';
import type { Loan, CreateLoanData, UpdateLoanData } from '../types/loan';

export const Loans: React.FC = () => {
  const {
    loans,
    loading,
    error,
    totalRemainingDebt,
    totalPaidAmount,
    nextPaymentDue,
    overduePayments,
    upcomingPayments,
    activeLoansCount,
    completedLoansCount,
    createLoan,
    updateLoan,
    deleteLoan,
    markPaymentAsPaid,
    unmarkPaymentAsPaid,
    getLoanProgress,
    getLoanRemainingAmount,
  } = useLoans();

  const { banks } = useBanks();

  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);

  // Derive selectedLoan from loans array to keep it in sync
  const selectedLoan = useMemo(() => {
    if (!selectedLoanId) return null;
    return loans.find(l => l.id === selectedLoanId) || null;
  }, [loans, selectedLoanId]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filter loans based on completion status
  const filteredLoans = useMemo(() => {
    return loans.filter(loan => showCompleted ? loan.is_completed : !loan.is_completed);
  }, [loans, showCompleted]);

  // Paginate loans
  const totalPages = Math.ceil(filteredLoans.length / itemsPerPage);
  const paginatedLoans = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredLoans.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredLoans, currentPage]);

  // Reset page when filter changes
  useMemo(() => {
    setCurrentPage(1);
  }, [showCompleted]);

  const formatCurrency = (amount: number) => {
    if (hideAmounts) return '€ ••••••';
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

  const handleCreateLoan = async (data: CreateLoanData) => {
    return createLoan(data);
  };

  const handleUpdateLoan = async (data: CreateLoanData) => {
    if (!editingLoan) return { success: false, error: 'Nessun prestito selezionato' };

    const updateData: UpdateLoanData = {
      institution: data.institution,
      purpose: data.purpose,
      amount_requested: data.amount_requested,
      total_installments: data.total_installments,
      tan: data.tan,
      taeg: data.taeg,
      first_installment_date: data.first_installment_date,
      last_installment_date: data.last_installment_date,
      first_installment_amount: data.first_installment_amount,
      last_installment_amount: data.last_installment_amount,
      recurring_installment_amount: data.recurring_installment_amount,
      first_interest_amount: data.first_interest_amount,
    };

    return updateLoan(editingLoan.id, updateData);
  };

  const handleDeleteLoan = async (loan: Loan) => {
    const paidCount = (loan.payments || []).filter(p => p.is_paid).length;
    const message = paidCount > 0
      ? `Sei sicuro di voler eliminare il prestito "${loan.institution}"? Hai già pagato ${paidCount} rate.`
      : `Sei sicuro di voler eliminare il prestito "${loan.institution}"?`;

    if (window.confirm(message)) {
      const result = await deleteLoan(loan.id);
      if (!result.success) {
        alert(result.error || 'Errore durante l\'eliminazione');
      }
      setOpenMenuId(null);
    }
  };

  const openEditModal = (loan: Loan) => {
    setEditingLoan(loan);
    setShowLoanModal(true);
    setOpenMenuId(null);
  };

  const openScheduleModal = (loan: Loan) => {
    setSelectedLoanId(loan.id);
    setShowScheduleModal(true);
    setOpenMenuId(null);
  };

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-400">
        <AlertTriangle className="w-12 h-12 text-red-400 mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Errore nel caricamento</h2>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Prestiti</h1>
          <p className="text-gray-400 text-sm">
            Gestisci i tuoi finanziamenti e tieni traccia delle rate
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setHideAmounts(!hideAmounts)}
            className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
            title={hideAmounts ? 'Mostra importi' : 'Nascondi importi'}
          >
            {hideAmounts ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
          <button
            onClick={() => {
              setEditingLoan(null);
              setShowLoanModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nuovo Prestito
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Total Remaining Debt */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <TrendingDown className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-sm text-gray-400">Debito Residuo</span>
          </div>
          <p className="text-2xl font-bold text-blue-400">
            {formatCurrency(totalRemainingDebt)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {activeLoansCount} {activeLoansCount === 1 ? 'prestito attivo' : 'prestiti attivi'}
          </p>
        </div>

        {/* Total Paid */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <Check className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-sm text-gray-400">Totale Pagato</span>
          </div>
          <p className="text-2xl font-bold text-emerald-400">
            {formatCurrency(totalPaidAmount)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {completedLoansCount} {completedLoansCount === 1 ? 'prestito completato' : 'prestiti completati'}
          </p>
        </div>

        {/* Next Payment */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className={`p-2 rounded-lg ${
              overduePayments.length > 0
                ? 'bg-red-500/10'
                : upcomingPayments.length > 0
                  ? 'bg-yellow-500/10'
                  : 'bg-gray-500/10'
            }`}>
              {overduePayments.length > 0 ? (
                <AlertTriangle className="w-5 h-5 text-red-400" />
              ) : (
                <Calendar className="w-5 h-5 text-yellow-400" />
              )}
            </div>
            <span className="text-sm text-gray-400">Prossima Rata</span>
          </div>
          {overduePayments.length > 0 ? (
            <>
              <p className="text-2xl font-bold text-red-400">
                {formatCurrency(overduePayments[0].payment.amount)}
              </p>
              <p className="text-xs text-red-400 mt-1">
                Scaduta il {formatDate(overduePayments[0].payment.due_date)} - {overduePayments[0].loan.institution}
              </p>
            </>
          ) : nextPaymentDue ? (
            <>
              <p className="text-2xl font-bold text-white">
                {formatCurrency(nextPaymentDue.payment.amount)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatDate(nextPaymentDue.payment.due_date)} - {nextPaymentDue.loan.institution}
              </p>
            </>
          ) : (
            <>
              <p className="text-2xl font-bold text-gray-500">-</p>
              <p className="text-xs text-gray-500 mt-1">Nessuna rata in scadenza</p>
            </>
          )}
        </div>
      </div>

      {/* Alerts for overdue payments */}
      {overduePayments.length > 0 && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="font-semibold text-red-400">Rate Scadute</span>
          </div>
          <div className="space-y-2">
            {overduePayments.slice(0, 3).map(({ payment, loan }) => (
              <div key={payment.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-300">
                  {loan.institution} - Rata N. {payment.installment_number}
                </span>
                <span className="text-red-400 font-medium">
                  {formatCurrency(payment.amount)} - Scaduta il {formatDate(payment.due_date)}
                </span>
              </div>
            ))}
            {overduePayments.length > 3 && (
              <p className="text-xs text-gray-500">
                + {overduePayments.length - 3} altre rate scadute
              </p>
            )}
          </div>
        </div>
      )}

      {/* Filter Toggle */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setShowCompleted(false)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            !showCompleted
              ? 'bg-blue-500 text-white'
              : 'bg-[#1a1a1a] text-gray-400 hover:text-white'
          }`}
        >
          Attivi ({activeLoansCount})
        </button>
        <button
          onClick={() => setShowCompleted(true)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            showCompleted
              ? 'bg-blue-500 text-white'
              : 'bg-[#1a1a1a] text-gray-400 hover:text-white'
          }`}
        >
          Completati ({completedLoansCount})
        </button>
      </div>

      {/* Loans List */}
      {filteredLoans.length === 0 ? (
        <div className="text-center py-12">
          <CreditCard className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">
            {showCompleted ? 'Nessun prestito completato' : 'Nessun prestito attivo'}
          </h3>
          <p className="text-gray-400 mb-6">
            {showCompleted
              ? 'I prestiti estinti appariranno qui'
              : 'Aggiungi il tuo primo prestito per iniziare a tracciarlo'}
          </p>
          {!showCompleted && (
            <button
              onClick={() => {
                setEditingLoan(null);
                setShowLoanModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white font-medium rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Aggiungi Prestito
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedLoans.map((loan) => {
            const progress = getLoanProgress(loan);
            const remaining = getLoanRemainingAmount(loan);
            const hasOverdue = (loan.payments || []).some(
              p => !p.is_paid && p.due_date < new Date().toISOString().split('T')[0]
            );

            return (
              <div
                key={loan.id}
                className={`bg-[#111] border rounded-xl p-4 ${
                  hasOverdue ? 'border-red-500/50' : 'border-gray-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Left: Loan Info */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="text-2xl">{getLoanPurposeIcon(loan.purpose)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-white font-semibold truncate">
                          {loan.institution}
                        </h3>
                        {loan.is_completed && (
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded-full">
                            Completato
                          </span>
                        )}
                        {hasOverdue && !loan.is_completed && (
                          <span className="px-2 py-0.5 bg-red-500/20 text-red-400 text-xs rounded-full flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Rate scadute
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-400">{loan.purpose}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span>Importo: {formatCurrency(loan.amount_requested)}</span>
                        <span>TAN: {loan.tan}%</span>
                        <span>TAEG: {loan.taeg}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Progress and Actions */}
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-lg font-bold text-blue-400">
                        {formatCurrency(remaining)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {progress.paid} / {progress.total} rate
                      </p>
                    </div>

                    {/* Menu */}
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenuId(openMenuId === loan.id ? null : loan.id)}
                        className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>

                      {openMenuId === loan.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setOpenMenuId(null)}
                          />
                          <div className="absolute right-0 mt-1 w-48 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl z-20 overflow-hidden">
                            <button
                              onClick={() => openScheduleModal(loan)}
                              className="w-full px-4 py-2.5 text-left text-sm text-white hover:bg-blue-500/10 flex items-center gap-2 transition-colors"
                            >
                              <FileText className="w-4 h-4" />
                              Piano Ammortamento
                            </button>
                            <button
                              onClick={() => openEditModal(loan)}
                              className="w-full px-4 py-2.5 text-left text-sm text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                              Modifica
                            </button>
                            <button
                              onClick={() => handleDeleteLoan(loan)}
                              className="w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                              Elimina
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                    <span>Avanzamento</span>
                    <span>{progress.percent.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                {/* Quick action to view schedule */}
                <button
                  onClick={() => openScheduleModal(loan)}
                  className="mt-3 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Visualizza piano rate
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 px-4 py-3 bg-[#111] border border-gray-800 rounded-xl">
          <p className="text-xs text-gray-500">
            {filteredLoans.length} prestiti - Pagina {currentPage} di {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {getPageNumbers().map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                  page === currentPage
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <LoanModal
        isOpen={showLoanModal}
        onClose={() => {
          setShowLoanModal(false);
          setEditingLoan(null);
        }}
        onSubmit={editingLoan ? handleUpdateLoan : handleCreateLoan}
        loan={editingLoan}
      />

      <PaymentScheduleModal
        isOpen={showScheduleModal}
        onClose={() => {
          setShowScheduleModal(false);
          setSelectedLoanId(null);
        }}
        loan={selectedLoan}
        banks={banks}
        onMarkPaid={markPaymentAsPaid}
        onUnmarkPaid={unmarkPaymentAsPaid}
      />
    </div>
  );
};

import { useCallback, useMemo, useState } from 'react';
import { api, attempt } from '../lib/api';
import { useLoader } from './useLoader';
import type { Loan, LoanPayment, CreateLoanData, UpdateLoanData, MarkPaymentPaidData } from '../types/loan';

export const useLoans = () => {
  const [loans, setLoans] = useState<Loan[]>([]);

  const refresh = useCallback(async () => setLoans(await api.loans.list()), []);
  const { loading, error, reload } = useLoader(refresh);

  const createLoan = (data: CreateLoanData) => attempt(() => api.loans.create(data), refresh);
  const updateLoan = (id: string, data: UpdateLoanData) => attempt(() => api.loans.update(id, data), refresh);
  const deleteLoan = (id: string) => attempt(() => api.loans.remove(id), refresh);

  // Segna come pagata la rata e tutte le precedenti, registrando le uscite
  const markPaymentAsPaid = (data: MarkPaymentPaidData) => attempt(() => api.loans.pay(data), refresh);
  const unmarkPaymentAsPaid = (paymentId: string) => attempt(() => api.loans.unpay(paymentId), refresh);

  // Calculate total remaining debt
  const totalRemainingDebt = useMemo(() => {
    return loans
      .filter(loan => !loan.is_completed)
      .reduce((total, loan) => {
        const unpaidPayments = (loan.payments || []).filter(p => !p.is_paid);
        return total + unpaidPayments.reduce((sum, p) => sum + p.amount, 0);
      }, 0);
  }, [loans]);

  // Calculate total paid amount
  const totalPaidAmount = useMemo(() => {
    return loans.reduce((total, loan) => {
      const paidPayments = (loan.payments || []).filter(p => p.is_paid);
      return total + paidPayments.reduce((sum, p) => sum + p.amount, 0);
    }, 0);
  }, [loans]);

  // Get next payment due
  const nextPaymentDue = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    let nextPayment: LoanPayment | null = null;
    let nextLoan: Loan | null = null;

    for (const loan of loans) {
      if (loan.is_completed) continue;

      for (const payment of (loan.payments || [])) {
        if (payment.is_paid) continue;
        if (!nextPayment || payment.due_date < nextPayment.due_date) {
          nextPayment = payment;
          nextLoan = loan;
        }
      }
    }

    return nextPayment && nextLoan ? { payment: nextPayment, loan: nextLoan } : null;
  }, [loans]);

  // Get overdue payments
  const overduePayments = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const overdue: { payment: LoanPayment; loan: Loan }[] = [];

    for (const loan of loans) {
      if (loan.is_completed) continue;

      for (const payment of (loan.payments || [])) {
        if (!payment.is_paid && payment.due_date < today) {
          overdue.push({ payment, loan });
        }
      }
    }

    return overdue.sort((a, b) => a.payment.due_date.localeCompare(b.payment.due_date));
  }, [loans]);

  // Get payments due within next 7 days
  const upcomingPayments = useMemo(() => {
    const today = new Date();
    const weekFromNow = new Date(today);
    weekFromNow.setDate(weekFromNow.getDate() + 7);

    const todayStr = today.toISOString().split('T')[0];
    const weekStr = weekFromNow.toISOString().split('T')[0];

    const upcoming: { payment: LoanPayment; loan: Loan }[] = [];

    for (const loan of loans) {
      if (loan.is_completed) continue;

      for (const payment of (loan.payments || [])) {
        if (!payment.is_paid && payment.due_date >= todayStr && payment.due_date <= weekStr) {
          upcoming.push({ payment, loan });
        }
      }
    }

    return upcoming.sort((a, b) => a.payment.due_date.localeCompare(b.payment.due_date));
  }, [loans]);

  // Get active loans count
  const activeLoansCount = useMemo(() => {
    return loans.filter(loan => !loan.is_completed).length;
  }, [loans]);

  // Get completed loans count
  const completedLoansCount = useMemo(() => {
    return loans.filter(loan => loan.is_completed).length;
  }, [loans]);

  // Calculate loan progress (paid installments / total installments)
  const getLoanProgress = (loan: Loan): { paid: number; total: number; percent: number } => {
    const payments = loan.payments || [];
    const paid = payments.filter(p => p.is_paid).length;
    const total = payments.length;
    const percent = total > 0 ? (paid / total) * 100 : 0;
    return { paid, total, percent };
  };

  // Calculate loan remaining amount
  const getLoanRemainingAmount = (loan: Loan): number => {
    const payments = loan.payments || [];
    return payments.filter(p => !p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  };

  return {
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
    reload,
  };
};

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Loan, LoanPayment, CreateLoanData, UpdateLoanData, MarkPaymentPaidData } from '../types/loan';

export const useLoans = () => {
  const { user } = useAuth();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh loans with their payments
  const refreshLoans = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('loans')
        .select(`
          *,
          payments:loan_payments(
            *,
            bank:banks(*)
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      // Sort payments by installment_number within each loan
      const loansWithSortedPayments = (data || []).map(loan => ({
        ...loan,
        payments: (loan.payments || []).sort((a: LoanPayment, b: LoanPayment) =>
          a.installment_number - b.installment_number
        )
      }));

      setLoans(loansWithSortedPayments);
    } catch (err) {
      console.error('Error refreshing loans:', err);
    }
  }, [user]);

  // Initial fetch
  useEffect(() => {
    let isMounted = true;
    let timeoutId: NodeJS.Timeout;

    const loadData = async () => {
      if (!user) {
        if (isMounted) {
          setLoading(false);
          setLoans([]);
        }
        return;
      }

      timeoutId = setTimeout(() => {
        if (isMounted) {
          console.warn('Loans loading timeout - stopping loader');
          setLoading(false);
          setError('Timeout nel caricamento. Verifica la connessione.');
        }
      }, 15000);

      try {
        setLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase
          .from('loans')
          .select(`
            *,
            payments:loan_payments(
              *,
              bank:banks(*)
            )
          `)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!isMounted) return;

        if (fetchError) {
          console.error('Error fetching loans:', fetchError);
          setError(fetchError.message);
          setLoans([]);
        } else {
          // Sort payments by installment_number within each loan
          const loansWithSortedPayments = (data || []).map(loan => ({
            ...loan,
            payments: (loan.payments || []).sort((a: LoanPayment, b: LoanPayment) =>
              a.installment_number - b.installment_number
            )
          }));
          setLoans(loansWithSortedPayments);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error loading loans:', err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
          setLoans([]);
        }
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Generate payment schedule for a loan
  const generatePaymentSchedule = (loanData: CreateLoanData, loanId: string): Omit<LoanPayment, 'id' | 'created_at' | 'updated_at'>[] => {
    const payments: Omit<LoanPayment, 'id' | 'created_at' | 'updated_at'>[] = [];

    const firstDate = new Date(loanData.first_installment_date);
    const totalInstallments = loanData.total_installments;

    // Calculate approximate interest and capital portions
    // Using simplified French amortization assumption
    const totalAmount = loanData.recurring_installment_amount * (totalInstallments - 2) +
                        loanData.first_installment_amount +
                        loanData.last_installment_amount;
    const totalInterest = totalAmount - loanData.amount_requested;

    for (let i = 1; i <= totalInstallments; i++) {
      const dueDate = new Date(firstDate);
      dueDate.setMonth(dueDate.getMonth() + (i - 1));

      let amount: number;
      let interestAmount: number;

      if (i === 1) {
        amount = loanData.first_installment_amount;
        interestAmount = loanData.first_interest_amount;
      } else if (i === totalInstallments) {
        amount = loanData.last_installment_amount;
        // Last payment has minimal interest
        interestAmount = Math.max(0, totalInterest * 0.02);
      } else {
        amount = loanData.recurring_installment_amount;
        // Distribute interest proportionally (simplified)
        const remainingPayments = totalInstallments - i;
        const interestRatio = remainingPayments / totalInstallments;
        interestAmount = (totalInterest / totalInstallments) * (1 + interestRatio * 0.5);
      }

      const capitalAmount = amount - interestAmount;

      payments.push({
        loan_id: loanId,
        installment_number: i,
        due_date: dueDate.toISOString().split('T')[0],
        amount: Math.round(amount * 100) / 100,
        interest_amount: Math.round(Math.max(0, interestAmount) * 100) / 100,
        capital_amount: Math.round(Math.max(0, capitalAmount) * 100) / 100,
        is_paid: false,
        paid_date: null,
        bank_id: null,
      });
    }

    return payments;
  };

  // Create a new loan with payment schedule
  const createLoan = async (data: CreateLoanData): Promise<{ success: boolean; error?: string; loan?: Loan }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Insert loan
      const { data: newLoan, error: insertError } = await supabase
        .from('loans')
        .insert({
          user_id: user.id,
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
          is_completed: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Generate and insert payment schedule
      const payments = generatePaymentSchedule(data, newLoan.id);

      const { error: paymentsError } = await supabase
        .from('loan_payments')
        .insert(payments);

      if (paymentsError) {
        // Rollback loan if payments failed
        await supabase.from('loans').delete().eq('id', newLoan.id);
        throw paymentsError;
      }

      await refreshLoans();
      return { success: true, loan: newLoan };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update a loan (basic info only, not payment schedule)
  const updateLoan = async (id: string, data: UpdateLoanData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: updateError } = await supabase
        .from('loans')
        .update(data)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      await refreshLoans();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete a loan and all its payments
  const deleteLoan = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Payments will be deleted by CASCADE
      const { error: deleteError } = await supabase
        .from('loans')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      await refreshLoans();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Mark a payment as paid and create corresponding expense
  // Also marks all previous unpaid payments as paid
  const markPaymentAsPaid = async (data: MarkPaymentPaidData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Get the selected payment and loan info
      const { data: selectedPayment, error: paymentFetchError } = await supabase
        .from('loan_payments')
        .select(`
          *,
          loan:loans(*)
        `)
        .eq('id', data.payment_id)
        .single();

      if (paymentFetchError) throw paymentFetchError;
      if (!selectedPayment) throw new Error('Pagamento non trovato');

      // Get all unpaid payments up to and including the selected one
      const { data: unpaidPayments, error: unpaidFetchError } = await supabase
        .from('loan_payments')
        .select('*')
        .eq('loan_id', selectedPayment.loan_id)
        .eq('is_paid', false)
        .lte('installment_number', selectedPayment.installment_number)
        .order('installment_number', { ascending: true });

      if (unpaidFetchError) throw unpaidFetchError;
      if (!unpaidPayments || unpaidPayments.length === 0) {
        return { success: false, error: 'Nessun pagamento da effettuare' };
      }

      // Find or create "Prestito/Mutuo" expense category
      let categoryId: string;

      const { data: existingCategories } = await supabase
        .from('expense_categories')
        .select('id')
        .eq('name', 'Prestito/Mutuo')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .limit(1);

      if (!existingCategories || existingCategories.length === 0) {
        const { data: newCategory, error: categoryCreateError } = await supabase
          .from('expense_categories')
          .insert({
            user_id: user.id,
            name: 'Prestito/Mutuo',
            icon: '💳',
            is_default: false,
          })
          .select('id')
          .single();

        if (categoryCreateError) throw categoryCreateError;
        categoryId = newCategory.id;
      } else {
        categoryId = existingCategories[0].id;
      }

      // Calculate total amount for all payments
      let totalAmount = 0;

      // Process each unpaid payment
      for (const payment of unpaidPayments) {
        // Update payment as paid
        const { error: updateError } = await supabase
          .from('loan_payments')
          .update({
            is_paid: true,
            paid_date: data.paid_date,
            bank_id: data.bank_id,
          })
          .eq('id', payment.id);

        if (updateError) throw updateError;

        // Create expense record for this payment
        const { error: expenseError } = await supabase
          .from('expenses')
          .insert({
            user_id: user.id,
            date: data.paid_date,
            category_id: categoryId,
            amount: payment.amount,
            bank_id: data.bank_id,
            note: `Rata N. ${payment.installment_number} - ${selectedPayment.loan.institution}`,
            loan_payment_id: payment.id,
          });

        if (expenseError) throw expenseError;

        totalAmount += payment.amount;
      }

      // Update bank balance once with total amount
      if (data.bank_id && totalAmount > 0) {
        const { data: bankData, error: bankFetchError } = await supabase
          .from('banks')
          .select('balance')
          .eq('id', data.bank_id)
          .single();

        if (bankFetchError) throw bankFetchError;

        const { error: bankUpdateError } = await supabase
          .from('banks')
          .update({ balance: bankData.balance - totalAmount })
          .eq('id', data.bank_id);

        if (bankUpdateError) throw bankUpdateError;
      }

      // Check if all payments are paid, mark loan as completed
      const { data: allPayments, error: allPaymentsError } = await supabase
        .from('loan_payments')
        .select('is_paid')
        .eq('loan_id', selectedPayment.loan_id);

      if (!allPaymentsError && allPayments) {
        const allPaid = allPayments.every(p => p.is_paid);
        if (allPaid) {
          await supabase
            .from('loans')
            .update({ is_completed: true })
            .eq('id', selectedPayment.loan_id);
        }
      }

      await refreshLoans();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nel pagamento' };
    }
  };

  // Unmark a payment as paid (revert)
  const unmarkPaymentAsPaid = async (paymentId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Get payment info
      const { data: payment, error: paymentFetchError } = await supabase
        .from('loan_payments')
        .select('*, loan:loans(*)')
        .eq('id', paymentId)
        .single();

      if (paymentFetchError) throw paymentFetchError;
      if (!payment) throw new Error('Pagamento non trovato');
      if (!payment.is_paid) throw new Error('Il pagamento non risulta pagato');

      // Delete the associated expense
      const { error: expenseDeleteError } = await supabase
        .from('expenses')
        .delete()
        .eq('loan_payment_id', paymentId)
        .eq('user_id', user.id);

      if (expenseDeleteError) throw expenseDeleteError;

      // Revert bank balance if bank_id was set
      if (payment.bank_id) {
        const { data: bankData, error: bankFetchError } = await supabase
          .from('banks')
          .select('balance')
          .eq('id', payment.bank_id)
          .single();

        if (bankFetchError) throw bankFetchError;

        const { error: bankUpdateError } = await supabase
          .from('banks')
          .update({ balance: bankData.balance + payment.amount })
          .eq('id', payment.bank_id);

        if (bankUpdateError) throw bankUpdateError;
      }

      // Update payment as unpaid
      const { error: updateError } = await supabase
        .from('loan_payments')
        .update({
          is_paid: false,
          paid_date: null,
          bank_id: null,
        })
        .eq('id', paymentId);

      if (updateError) throw updateError;

      // Mark loan as not completed
      await supabase
        .from('loans')
        .update({ is_completed: false })
        .eq('id', payment.loan_id);

      await refreshLoans();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'annullamento' };
    }
  };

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

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      await refreshLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user, refreshLoans]);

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
    refreshLoans,
    reload,
  };
};

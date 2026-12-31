import type { Database } from '../database.ts';
import type { Bank } from '../../src/types/bank.ts';
import type { CreateLoanData, Loan, LoanPayment, MarkPaymentPaidData, UpdateLoanData } from '../../src/types/loan.ts';
import { createCategoryStore } from './categories.ts';
import { createMovementService, LOAN_CATEGORY } from './movements.ts';
import { groupBy, money, newId, now } from './util.ts';

/** Aggiunge mesi a una data ISO restando nel mese giusto (31 gen + 1 = 28/29 feb). */
export const addMonths = (isoDate: string, months: number): string => {
  const [year, month, day] = isoDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
};

type Installment = Pick<LoanPayment, 'installment_number' | 'due_date' | 'amount' | 'interest_amount' | 'capital_amount'>;

/** Piano rate con ripartizione semplificata degli interessi (alla francese, approssimata). */
export const buildSchedule = (loan: CreateLoanData): Installment[] => {
  const total = loan.total_installments;
  const totalAmount =
    total === 1
      ? loan.first_installment_amount
      : loan.recurring_installment_amount * (total - 2) + loan.first_installment_amount + loan.last_installment_amount;
  const totalInterest = totalAmount - loan.amount_requested;

  return Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    let amount = loan.recurring_installment_amount;
    let interest = (totalInterest / total) * (1 + ((total - number) / total) * 0.5);
    if (number === 1) {
      amount = loan.first_installment_amount;
      interest = loan.first_interest_amount;
    } else if (number === total) {
      amount = loan.last_installment_amount;
      interest = totalInterest * 0.02;
    }
    return {
      installment_number: number,
      due_date: addMonths(loan.first_installment_date, index),
      amount: money(amount),
      interest_amount: money(Math.max(0, interest)),
      capital_amount: money(Math.max(0, amount - interest)),
    };
  });
};

export const createLoanService = (db: Database) => {
  const expenses = createMovementService(db, 'expense');
  const expenseCategories = createCategoryStore(db, 'expense_categories');

  const getPayment = (id: string): LoanPayment => {
    const payment = db.get<LoanPayment>('SELECT * FROM loan_payments WHERE id = ?', id);
    if (!payment) throw new Error('Pagamento non trovato');
    return payment;
  };

  const refreshCompletion = (loanId: string) =>
    db.run(
      `UPDATE loans SET updated_at = ?1, is_completed =
         NOT EXISTS (SELECT 1 FROM loan_payments WHERE loan_id = ?2 AND is_paid = 0) WHERE id = ?2`,
      now(), loanId,
    );

  return {
    list(): Loan[] {
      const banks = new Map(db.all<Bank>('SELECT * FROM banks').map((b) => [b.id, b]));
      const payments = groupBy(
        db.all<LoanPayment>('SELECT * FROM loan_payments ORDER BY installment_number'),
        (p) => p.loan_id,
      );
      return db.all<Loan>('SELECT * FROM loans ORDER BY created_at DESC, rowid DESC').map((loan) => ({
        ...loan,
        payments: (payments.get(loan.id) ?? []).map((p) => ({
          ...p,
          bank: p.bank_id ? banks.get(p.bank_id) : undefined,
        })),
      }));
    },

    create: (data: CreateLoanData): Loan =>
      db.tx(() => {
        if (!Number.isInteger(data.total_installments) || data.total_installments < 1) {
          throw new Error('Numero di rate non valido');
        }
        const id = newId();
        db.insert('loans', {
          id,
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
          created_at: now(),
          updated_at: now(),
        });
        for (const installment of buildSchedule(data)) {
          db.insert('loan_payments', { id: newId(), loan_id: id, ...installment, created_at: now(), updated_at: now() });
        }
        return db.get<Loan>('SELECT * FROM loans WHERE id = ?', id)!;
      }),

    /** Modifica solo i dati anagrafici: il piano rate resta quello creato all'inizio. */
    update(id: string, data: UpdateLoanData): void {
      db.update('loans', id, { ...data, updated_at: now() }, [
        'institution', 'purpose', 'amount_requested', 'total_installments', 'tan', 'taeg',
        'first_installment_date', 'last_installment_date', 'first_installment_amount',
        'last_installment_amount', 'recurring_installment_amount', 'first_interest_amount',
        'is_completed', 'updated_at',
      ]);
    },

    remove(id: string): void {
      db.run('DELETE FROM loans WHERE id = ?', id);
    },

    /** Paga la rata scelta e tutte le precedenti non pagate, registrando le relative uscite. */
    pay: (data: MarkPaymentPaidData): void =>
      db.tx(() => {
        const selected = getPayment(data.payment_id);
        const { institution } = db.get<Loan>('SELECT * FROM loans WHERE id = ?', selected.loan_id)!;
        const unpaid = db.all<LoanPayment>(
          `SELECT * FROM loan_payments WHERE loan_id = ? AND is_paid = 0 AND installment_number <= ?
           ORDER BY installment_number`,
          selected.loan_id, selected.installment_number,
        );
        if (unpaid.length === 0) throw new Error('Nessun pagamento da effettuare');

        const category = expenseCategories.findOrCreate(LOAN_CATEGORY, '💳');
        for (const payment of unpaid) {
          db.run(
            'UPDATE loan_payments SET is_paid = 1, paid_date = ?, bank_id = ?, updated_at = ? WHERE id = ?',
            data.paid_date, data.bank_id, now(), payment.id,
          );
          expenses.create(
            {
              date: data.paid_date,
              category_id: category.id,
              amount: payment.amount,
              bank_id: data.bank_id,
              note: `Rata N. ${payment.installment_number} - ${institution}`,
            },
            { loan_payment_id: payment.id },
          );
        }
        refreshCompletion(selected.loan_id);
      }),

    /**
     * Annulla il pagamento. Il saldo viene ripristinato eliminando l'uscita collegata:
     * se l'utente l'aveva già eliminata a mano, il rimborso è già avvenuto.
     */
    unpay: (paymentId: string): void =>
      db.tx(() => {
        const payment = getPayment(paymentId);
        if (!payment.is_paid) throw new Error('Il pagamento non risulta pagato');
        for (const { id } of db.all<{ id: string }>('SELECT id FROM expenses WHERE loan_payment_id = ?', paymentId)) {
          expenses.remove(id);
        }
        db.run(
          'UPDATE loan_payments SET is_paid = 0, paid_date = NULL, bank_id = NULL, updated_at = ? WHERE id = ?',
          now(), paymentId,
        );
        refreshCompletion(payment.loan_id);
      }),
  };
};

import React, { useState, useEffect, useRef } from 'react';
import { X, Loader2, ChevronDown } from 'lucide-react';
import type { Loan, CreateLoanData, LOAN_PURPOSES } from '../../types/loan';
import { getLoanPurposeIcon } from '../../types/loan';

const PURPOSES: typeof LOAN_PURPOSES = [
  { name: 'Auto', icon: '🚗' },
  { name: 'Casa', icon: '🏠' },
  { name: 'Studi', icon: '🎓' },
  { name: 'Personale', icon: '💰' },
  { name: 'Medico', icon: '🏥' },
  { name: 'Ristrutturazione', icon: '🔧' },
  { name: 'Elettrodomestici', icon: '🔌' },
  { name: 'Viaggio', icon: '✈️' },
  { name: 'Altro', icon: '📋' },
];

interface LoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateLoanData) => Promise<{ success: boolean; error?: string }>;
  loan?: Loan | null;
}

export const LoanModal: React.FC<LoanModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loan,
}) => {
  const [institution, setInstitution] = useState('');
  const [purpose, setPurpose] = useState('');
  const [amountRequested, setAmountRequested] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('');
  const [tan, setTan] = useState('');
  const [taeg, setTaeg] = useState('');
  const [firstInstallmentDate, setFirstInstallmentDate] = useState('');
  const [lastInstallmentDate, setLastInstallmentDate] = useState('');
  const [firstInstallmentAmount, setFirstInstallmentAmount] = useState('');
  const [lastInstallmentAmount, setLastInstallmentAmount] = useState('');
  const [recurringInstallmentAmount, setRecurringInstallmentAmount] = useState('');
  const [firstInterestAmount, setFirstInterestAmount] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showPurposeDropdown, setShowPurposeDropdown] = useState(false);
  const purposeDropdownRef = useRef<HTMLDivElement>(null);

  const isEditing = !!loan;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (purposeDropdownRef.current && !purposeDropdownRef.current.contains(event.target as Node)) {
        setShowPurposeDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset form when modal opens/closes or loan changes
  useEffect(() => {
    if (isOpen) {
      if (loan) {
        setInstitution(loan.institution);
        setPurpose(loan.purpose);
        setAmountRequested(loan.amount_requested.toString());
        setTotalInstallments(loan.total_installments.toString());
        setTan(loan.tan.toString());
        setTaeg(loan.taeg.toString());
        setFirstInstallmentDate(loan.first_installment_date);
        setLastInstallmentDate(loan.last_installment_date);
        setFirstInstallmentAmount(loan.first_installment_amount.toString());
        setLastInstallmentAmount(loan.last_installment_amount.toString());
        setRecurringInstallmentAmount(loan.recurring_installment_amount.toString());
        setFirstInterestAmount(loan.first_interest_amount.toString());
      } else {
        setInstitution('');
        setPurpose('');
        setAmountRequested('');
        setTotalInstallments('');
        setTan('');
        setTaeg('');
        setFirstInstallmentDate('');
        setLastInstallmentDate('');
        setFirstInstallmentAmount('');
        setLastInstallmentAmount('');
        setRecurringInstallmentAmount('');
        setFirstInterestAmount('');
      }
      setError(null);
      setShowPurposeDropdown(false);
    }
  }, [isOpen, loan]);

  // Auto-calculate last installment date based on first date and total installments
  useEffect(() => {
    if (firstInstallmentDate && totalInstallments) {
      const numInstallments = parseInt(totalInstallments);
      if (numInstallments > 0) {
        const firstDate = new Date(firstInstallmentDate);
        const lastDate = new Date(firstDate);
        lastDate.setMonth(lastDate.getMonth() + numInstallments - 1);
        setLastInstallmentDate(lastDate.toISOString().split('T')[0]);
      }
    }
  }, [firstInstallmentDate, totalInstallments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!institution.trim()) {
      setError('Inserisci l\'istituto erogante');
      return;
    }

    if (!purpose) {
      setError('Seleziona la motivazione');
      return;
    }

    const amountNum = parseFloat(amountRequested);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Inserisci un importo richiesto valido');
      return;
    }

    const installmentsNum = parseInt(totalInstallments);
    if (isNaN(installmentsNum) || installmentsNum <= 0) {
      setError('Inserisci un numero di rate valido');
      return;
    }

    const tanNum = parseFloat(tan);
    if (isNaN(tanNum) || tanNum < 0) {
      setError('Inserisci un TAN valido');
      return;
    }

    const taegNum = parseFloat(taeg);
    if (isNaN(taegNum) || taegNum < 0) {
      setError('Inserisci un TAEG valido');
      return;
    }

    if (!firstInstallmentDate) {
      setError('Seleziona la data della prima rata');
      return;
    }

    if (!lastInstallmentDate) {
      setError('Seleziona la data dell\'ultima rata');
      return;
    }

    const firstAmountNum = parseFloat(firstInstallmentAmount);
    if (isNaN(firstAmountNum) || firstAmountNum <= 0) {
      setError('Inserisci l\'importo della prima rata');
      return;
    }

    const lastAmountNum = parseFloat(lastInstallmentAmount);
    if (isNaN(lastAmountNum) || lastAmountNum <= 0) {
      setError('Inserisci l\'importo dell\'ultima rata');
      return;
    }

    const recurringAmountNum = parseFloat(recurringInstallmentAmount);
    if (isNaN(recurringAmountNum) || recurringAmountNum <= 0) {
      setError('Inserisci l\'importo della rata ricorrente');
      return;
    }

    const firstInterestNum = parseFloat(firstInterestAmount);
    if (isNaN(firstInterestNum) || firstInterestNum < 0) {
      setError('Inserisci la quota interessi della prima rata');
      return;
    }

    setLoading(true);

    const data: CreateLoanData = {
      institution: institution.trim(),
      purpose,
      amount_requested: amountNum,
      total_installments: installmentsNum,
      tan: tanNum,
      taeg: taegNum,
      first_installment_date: firstInstallmentDate,
      last_installment_date: lastInstallmentDate,
      first_installment_amount: firstAmountNum,
      last_installment_amount: lastAmountNum,
      recurring_installment_amount: recurringAmountNum,
      first_interest_amount: firstInterestNum,
    };

    const result = await onSubmit(data);

    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Si è verificato un errore');
    }
  };

  const selectedPurpose = PURPOSES.find(p => p.name === purpose);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Modifica Prestito' : 'Nuovo Prestito'}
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

          {/* Institution */}
          <div>
            <label htmlFor="institution" className="block text-sm font-medium text-gray-300 mb-2">
              Istituto Erogante *
            </label>
            <input
              id="institution"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="es. Findomestic, Agos, Unicredit"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Purpose */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Motivazione *
            </label>
            <div className="relative" ref={purposeDropdownRef}>
              <button
                type="button"
                onClick={() => setShowPurposeDropdown(!showPurposeDropdown)}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors flex items-center justify-between"
              >
                <span className={selectedPurpose ? 'text-white' : 'text-gray-500'}>
                  {selectedPurpose ? `${selectedPurpose.icon} ${selectedPurpose.name}` : 'Seleziona motivazione'}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showPurposeDropdown ? 'rotate-180' : ''}`} />
              </button>

              {showPurposeDropdown && (
                <div className="absolute z-20 w-full mt-1 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl overflow-hidden">
                  <div className="max-h-48 overflow-y-auto">
                    {PURPOSES.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setPurpose(p.name);
                          setShowPurposeDropdown(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left flex items-center gap-2 hover:bg-blue-500/10 transition-colors ${
                          purpose === p.name ? 'bg-blue-500/20 text-blue-400' : 'text-white'
                        }`}
                      >
                        <span className="text-lg">{p.icon}</span>
                        <span className="text-sm">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Amount Requested */}
          <div>
            <label htmlFor="amountRequested" className="block text-sm font-medium text-gray-300 mb-2">
              Importo Richiesto *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="amountRequested"
                type="number"
                step="0.01"
                min="0"
                value={amountRequested}
                onChange={(e) => setAmountRequested(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="10000.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* Total Installments */}
          <div>
            <label htmlFor="totalInstallments" className="block text-sm font-medium text-gray-300 mb-2">
              Numero Rate *
            </label>
            <input
              id="totalInstallments"
              type="number"
              min="1"
              value={totalInstallments}
              onChange={(e) => setTotalInstallments(e.target.value)}
              onWheel={(e) => (e.target as HTMLInputElement).blur()}
              placeholder="24"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* TAN and TAEG */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tan" className="block text-sm font-medium text-gray-300 mb-2">
                TAN % *
              </label>
              <input
                id="tan"
                type="number"
                step="0.001"
                min="0"
                value={tan}
                onChange={(e) => setTan(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="5.90"
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label htmlFor="taeg" className="block text-sm font-medium text-gray-300 mb-2">
                TAEG % *
              </label>
              <input
                id="taeg"
                type="number"
                step="0.001"
                min="0"
                value={taeg}
                onChange={(e) => setTaeg(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="6.50"
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* First and Last Installment Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="firstInstallmentDate" className="block text-sm font-medium text-gray-300 mb-2">
                Prima Rata *
              </label>
              <input
                id="firstInstallmentDate"
                type="date"
                value={firstInstallmentDate}
                onChange={(e) => setFirstInstallmentDate(e.target.value)}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label htmlFor="lastInstallmentDate" className="block text-sm font-medium text-gray-300 mb-2">
                Ultima Rata *
              </label>
              <input
                id="lastInstallmentDate"
                type="date"
                value={lastInstallmentDate}
                onChange={(e) => setLastInstallmentDate(e.target.value)}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* Installment Amounts */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="firstInstallmentAmount" className="block text-sm font-medium text-gray-300 mb-2">
                1° Rata €
              </label>
              <input
                id="firstInstallmentAmount"
                type="number"
                step="0.01"
                min="0"
                value={firstInstallmentAmount}
                onChange={(e) => setFirstInstallmentAmount(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="450.00"
                className="w-full px-3 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors text-sm"
              />
            </div>
            <div>
              <label htmlFor="recurringInstallmentAmount" className="block text-sm font-medium text-gray-300 mb-2">
                Rata € *
              </label>
              <input
                id="recurringInstallmentAmount"
                type="number"
                step="0.01"
                min="0"
                value={recurringInstallmentAmount}
                onChange={(e) => setRecurringInstallmentAmount(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="450.00"
                className="w-full px-3 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors text-sm"
              />
            </div>
            <div>
              <label htmlFor="lastInstallmentAmount" className="block text-sm font-medium text-gray-300 mb-2">
                Ultima €
              </label>
              <input
                id="lastInstallmentAmount"
                type="number"
                step="0.01"
                min="0"
                value={lastInstallmentAmount}
                onChange={(e) => setLastInstallmentAmount(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="450.00"
                className="w-full px-3 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors text-sm"
              />
            </div>
          </div>

          {/* First Interest Amount */}
          <div>
            <label htmlFor="firstInterestAmount" className="block text-sm font-medium text-gray-300 mb-2">
              Quota Interessi 1° Rata € *
            </label>
            <input
              id="firstInterestAmount"
              type="number"
              step="0.01"
              min="0"
              value={firstInterestAmount}
              onChange={(e) => setFirstInterestAmount(e.target.value)}
              onWheel={(e) => (e.target as HTMLInputElement).blur()}
              placeholder="49.17"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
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
              className="flex-1 px-4 py-3 bg-blue-500 hover:bg-blue-400 disabled:bg-blue-500/50 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvataggio...
                </>
              ) : isEditing ? (
                'Salva Modifiche'
              ) : (
                'Crea Prestito'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Loader2, Plus, Search, ChevronDown } from 'lucide-react';
import type { Expense, ExpenseCategory, CreateExpenseData, CreateExpenseCategoryData } from '../../types/expense';
import type { Bank } from '../../types/bank';

const CATEGORY_ICONS = [
  '🛒', '🍽️', '🏠', '🚗', '⛽', '🎬', '🎮', '👕', '💊', '📱',
  '💳', '✈️', '🎓', '🏥', '💇', '🐕', '🎁', '📦', '🔧', '💡',
  '🚌', '🏋️', '☕', '🍺', '📚', '🎵', '💻', '📺', '🛠️', '🧹',
];

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateExpenseData) => Promise<{ success: boolean; error?: string }>;
  onCreateCategory?: (data: CreateExpenseCategoryData) => Promise<{ success: boolean; error?: string; category?: ExpenseCategory; existingCategory?: ExpenseCategory }>;
  expense?: Expense | null;
  categories: ExpenseCategory[];
  banks: Bank[];
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onCreateCategory,
  expense,
  categories,
  banks,
}) => {
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [bankId, setBankId] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New category form
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('🛒');
  const [creatingCategory, setCreatingCategory] = useState(false);

  // Temporarily store newly created category until props update
  const [justCreatedCategory, setJustCreatedCategory] = useState<ExpenseCategory | null>(null);

  // Category search
  const [categorySearch, setCategorySearch] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  const isEditing = !!expense;

  // Filter and sort categories based on search
  const filteredCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'it'));
    if (!categorySearch.trim()) return sorted;
    const search = categorySearch.toLowerCase();
    return sorted.filter(cat => cat.name.toLowerCase().includes(search));
  }, [categories, categorySearch]);

  // Get selected category name for display (check justCreatedCategory first)
  const selectedCategory = justCreatedCategory?.id === categoryId
    ? justCreatedCategory
    : categories.find(c => c.id === categoryId);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target as Node)) {
        setShowCategoryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset form when modal opens/closes or expense changes
  useEffect(() => {
    if (isOpen) {
      if (expense) {
        setDate(expense.date);
        setCategoryId(expense.category_id);
        setAmount(expense.amount.toString());
        setBankId(expense.bank_id || '');
        setNote(expense.note || '');
      } else {
        // Default to today's date
        const today = new Date().toISOString().split('T')[0];
        setDate(today);
        setCategoryId('');
        setAmount('');
        setBankId(banks.length > 0 ? banks[0].id : '');
        setNote('');
      }
      setError(null);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('🛒');
      setCategorySearch('');
      setShowCategoryDropdown(false);
      setJustCreatedCategory(null);
    }
  }, [isOpen, expense, banks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError('Seleziona una data');
      return;
    }

    if (!categoryId) {
      setError('Seleziona una categoria');
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Inserisci un importo valido maggiore di zero');
      return;
    }

    if (!bankId) {
      setError('Seleziona una banca');
      return;
    }

    setLoading(true);

    const data: CreateExpenseData = {
      date,
      category_id: categoryId,
      amount: amountNum,
      bank_id: bankId,
      note: note.trim() || undefined,
    };

    const result = await onSubmit(data);

    setLoading(false);

    if (result.success) {
      onClose();
    } else {
      setError(result.error || 'Si è verificato un errore');
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setError('Inserisci il nome della categoria');
      return;
    }

    if (!onCreateCategory) return;

    setCreatingCategory(true);
    setError(null);

    const result = await onCreateCategory({
      name: newCategoryName.trim(),
      icon: newCategoryIcon,
    });

    setCreatingCategory(false);

    if (result.success && result.category) {
      setJustCreatedCategory(result.category);
      setCategoryId(result.category.id);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('🛒');
    } else if (result.existingCategory) {
      // Category already exists - offer to use it
      setError(`Esiste già la categoria "${result.existingCategory.name}". Selezionala dalla lista.`);
      // Auto-select the existing category
      setCategoryId(result.existingCategory.id);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('🛒');
    } else {
      setError(result.error || 'Errore nella creazione della categoria');
    }
  };

  if (!isOpen) return null;

  const activeBanks = banks.filter((b) => !b.is_archived);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Modifica Uscita' : 'Nuova Uscita'}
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

          {/* Date */}
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-gray-300 mb-2">
              Data *
            </label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Categoria *
            </label>
            {!showNewCategory ? (
              <>
                <div className="relative" ref={categoryDropdownRef}>
                  {/* Category selector button */}
                  <button
                    type="button"
                    onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                    className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-red-500 transition-colors flex items-center justify-between"
                  >
                    <span className={selectedCategory ? 'text-white' : 'text-gray-500'}>
                      {selectedCategory ? `${selectedCategory.icon} ${selectedCategory.name}` : 'Seleziona categoria'}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Dropdown */}
                  {showCategoryDropdown && (
                    <div className="absolute z-20 w-full mt-1 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl overflow-hidden">
                      {/* Search input */}
                      <div className="p-2 border-b border-gray-700">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                          <input
                            type="text"
                            value={categorySearch}
                            onChange={(e) => setCategorySearch(e.target.value)}
                            placeholder="Cerca categoria..."
                            className="w-full pl-9 pr-3 py-2 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-500 text-sm"
                            autoFocus
                          />
                        </div>
                      </div>

                      {/* Category list */}
                      <div className="max-h-48 overflow-y-auto">
                        {filteredCategories.length > 0 ? (
                          filteredCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setCategoryId(cat.id);
                                setShowCategoryDropdown(false);
                                setCategorySearch('');
                              }}
                              className={`w-full px-4 py-2.5 text-left flex items-center gap-2 hover:bg-red-500/10 transition-colors ${
                                categoryId === cat.id ? 'bg-red-500/20 text-red-400' : 'text-white'
                              }`}
                            >
                              <span className="text-lg">{cat.icon}</span>
                              <span className="text-sm">{cat.name}</span>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-sm text-gray-500 text-center">
                            Nessuna categoria trovata
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {onCreateCategory && (
                  <button
                    type="button"
                    onClick={() => setShowNewCategory(true)}
                    className="mt-2 flex items-center gap-1 text-sm text-red-400 hover:text-red-300 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Nuova categoria
                  </button>
                )}
              </>
            ) : (
              <div className="space-y-3 p-3 bg-[#0a0a0a] border border-gray-700 rounded-lg">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Nome categoria</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="es. Supermercato"
                    className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-500 transition-colors text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Icona</label>
                  <div className="flex flex-wrap gap-1">
                    {CATEGORY_ICONS.map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setNewCategoryIcon(icon)}
                        className={`w-8 h-8 text-sm rounded flex items-center justify-center transition-colors ${
                          newCategoryIcon === icon
                            ? 'bg-red-500/20 border border-red-500'
                            : 'bg-[#1a1a1a] border border-gray-700 hover:border-gray-600'
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCategory(false);
                      setNewCategoryName('');
                      setNewCategoryIcon('🛒');
                    }}
                    className="flex-1 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    disabled={creatingCategory}
                    className="flex-1 px-3 py-2 bg-red-500 hover:bg-red-400 disabled:bg-red-500/50 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-1"
                  >
                    {creatingCategory ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Crea'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-300 mb-2">
              Importo *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-500 transition-colors"
              />
            </div>
          </div>

          {/* Bank */}
          <div>
            <label htmlFor="bank" className="block text-sm font-medium text-gray-300 mb-2">
              Banca di Addebito *
            </label>
            {activeBanks.length === 0 ? (
              <p className="text-sm text-gray-500">
                Nessuna banca disponibile. Aggiungi prima una banca.
              </p>
            ) : (
              <select
                id="bank"
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
                className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-red-500 transition-colors"
              >
                <option value="">Seleziona banca</option>
                {activeBanks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.icon} {bank.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Note */}
          <div>
            <label htmlFor="note" className="block text-sm font-medium text-gray-300 mb-2">
              Nota <span className="text-gray-500">(opzionale)</span>
            </label>
            <textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="es. Spesa settimanale"
              rows={2}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-500 transition-colors resize-none"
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
              disabled={loading || activeBanks.length === 0}
              className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-400 disabled:bg-red-500/50 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvataggio...
                </>
              ) : isEditing ? (
                'Salva Modifiche'
              ) : (
                'Aggiungi Uscita'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

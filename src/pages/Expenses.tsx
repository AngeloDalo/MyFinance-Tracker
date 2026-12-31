import React, { useState, useMemo } from 'react';
import {
  Plus,
  ArrowDownLeft,
  TrendingUp,
  TrendingDown,
  Calendar,
  MoreVertical,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Search,
  Settings,
  X,
  BarChart3,
  Upload,
  FileText,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useExpenses, PROTECTED_CATEGORY_NAME } from '../hooks/useExpenses';
import { useBanks } from '../hooks/useBanks';
import { ExpenseModal } from '../components/expenses/ExpenseModal';
import { ImportCsvModal } from '../components/expenses/ImportCsvModal';
import { ErrorRetry } from '../components/ErrorRetry';
import { askConfirm, showMessage } from '../lib/dialog';
import type { Expense, CreateExpenseData, UpdateExpenseData, ExpenseCategory } from '../types/expense';

// Available icons for categories
const CATEGORY_ICONS = [
  '🛒', '🍽️', '🏠', '🚗', '⛽', '🎬', '🎮', '👕', '💊', '📱',
  '💳', '✈️', '🎓', '🏥', '💇', '🐕', '🎁', '📦', '🔧', '💡',
  '🚌', '🏋️', '☕', '🍺', '📚', '🎵', '💻', '📺', '🛠️', '🧹',
];

// Helper to get month options for the last 12 months
const getMonthOptions = () => {
  const options: { value: string; label: string; month: number; year: number }[] = [];
  const now = new Date();

  for (let i = 0; i < 12; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const label = date.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    options.push({ value, label, month: date.getMonth(), year: date.getFullYear() });
  }

  return options;
};

export const Expenses: React.FC = () => {
  const {
    expenses,
    categories,
    loading,
    error,
    currentMonthTotal,
    previousMonthTotal,
    monthlyChange,
    createExpense,
    updateExpense,
    deleteExpense,
    createCategory,
    updateCategory,
    deleteCategory,
    mergeCategories,
    importFromCsv,
    parseCsv,
    reload,
  } = useExpenses();

  const { activeBanks } = useBanks();

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('current');

  // Category breakdown filters
  const monthOptions = useMemo(() => getMonthOptions(), []);
  const [breakdownMonth, setBreakdownMonth] = useState<string>(monthOptions[0]?.value || '');

  // Chart filters
  const [chartTimeframe, setChartTimeframe] = useState<'3' | '6' | '12' | 'all'>('6');
  const [chartCategory, setChartCategory] = useState<string>('all');

  // Category management
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [editingIconCategoryId, setEditingIconCategoryId] = useState<string | null>(null);
  const [updatingIconCategoryId, setUpdatingIconCategoryId] = useState<string | null>(null);
  const [editingNameCategoryId, setEditingNameCategoryId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState<string>('');
  const [updatingNameCategoryId, setUpdatingNameCategoryId] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<{ sourceId: string; targetCategory: ExpenseCategory } | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filter expenses for the list based on search, category, and month
  const filteredExpenses = useMemo(() => {
    let filtered = [...expenses];

    // Filter by month
    const now = new Date();
    if (filterMonth === 'current') {
      filtered = filtered.filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === now.getMonth() && expenseDate.getFullYear() === now.getFullYear();
      });
    } else if (filterMonth === 'previous') {
      const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      filtered = filtered.filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === prevMonth && expenseDate.getFullYear() === prevYear;
      });
    }

    // Filter by category
    if (filterCategory !== 'all') {
      filtered = filtered.filter((expense) => expense.category_id === filterCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (expense) =>
          expense.category?.name.toLowerCase().includes(query) ||
          expense.bank?.name.toLowerCase().includes(query) ||
          expense.note?.toLowerCase().includes(query) ||
          expense.amount.toString().includes(query)
      );
    }

    return filtered;
  }, [expenses, filterMonth, filterCategory, searchQuery]);

  // Calculate yearly summary
  const yearlySummary = useMemo(() => {
    const grouped: Record<number, { year: number; total: number; count: number }> = {};

    expenses.forEach((expense) => {
      const year = new Date(expense.date).getFullYear();
      if (!grouped[year]) {
        grouped[year] = { year, total: 0, count: 0 };
      }
      grouped[year].total += expense.amount;
      grouped[year].count += 1;
    });

    return Object.values(grouped).sort((a, b) => b.year - a.year);
  }, [expenses]);

  // Calculate category breakdown based on selected month
  const expensesByCategory = useMemo(() => {
    const [year, month] = breakdownMonth.split('-').map(Number);

    const grouped: Record<string, { category: ExpenseCategory; total: number; count: number }> = {};
    let totalForPeriod = 0;

    expenses
      .filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === month - 1 && expenseDate.getFullYear() === year;
      })
      .forEach((expense) => {
        totalForPeriod += expense.amount;
        if (expense.category) {
          if (!grouped[expense.category.id]) {
            grouped[expense.category.id] = {
              category: expense.category,
              total: 0,
              count: 0,
            };
          }
          grouped[expense.category.id].total += expense.amount;
          grouped[expense.category.id].count += 1;
        }
      });

    return {
      data: Object.values(grouped).sort((a, b) => b.total - a.total),
      total: totalForPeriod,
    };
  }, [expenses, breakdownMonth]);

  // Calculate chart data based on timeframe and category filter
  const chartData = useMemo(() => {
    const now = new Date();
    const monthsCount = chartTimeframe === 'all' ? 24 : parseInt(chartTimeframe);
    const months: { month: string; total: number; date: Date }[] = [];

    // Generate months
    for (let i = monthsCount - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
      months.push({ month: monthKey, total: 0, date });
    }

    // Filter and sum expenses
    expenses
      .filter((expense) => {
        // Filter by category if selected
        if (chartCategory !== 'all' && expense.category_id !== chartCategory) {
          return false;
        }
        return true;
      })
      .forEach((expense) => {
        const expenseDate = new Date(expense.date);
        const monthEntry = months.find(
          (m) => m.date.getMonth() === expenseDate.getMonth() && m.date.getFullYear() === expenseDate.getFullYear()
        );
        if (monthEntry) {
          monthEntry.total += expense.amount;
        }
      });

    return months.map(({ month, total }) => ({ month, total }));
  }, [expenses, chartTimeframe, chartCategory]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredExpenses.length / itemsPerPage);
  const paginatedExpenses = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredExpenses.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredExpenses, currentPage, itemsPerPage]);

  // Reset page when filters change
  const handleFilterChange = () => {
    setCurrentPage(1);
  };

  const handleCreateExpense = async (data: CreateExpenseData) => {
    return createExpense(data);
  };

  const handleUpdateExpense = async (data: CreateExpenseData) => {
    if (!editingExpense) return { success: false, error: 'Nessuna uscita selezionata' };
    const updateData: UpdateExpenseData = {
      date: data.date,
      category_id: data.category_id,
      amount: data.amount,
      bank_id: data.bank_id,
      note: data.note,
    };
    return updateExpense(editingExpense.id, updateData);
  };

  const handleDeleteExpense = async (expense: Expense) => {
    const message = expense.is_imported
      ? 'Sei sicuro di voler eliminare questa uscita importata?'
      : 'Sei sicuro di voler eliminare questa uscita? Il saldo della banca verrà aggiornato.';

    if (await askConfirm(message)) {
      const result = await deleteExpense(expense);
      if (!result.success) {
        void showMessage(result.error || 'Errore durante l\'eliminazione');
      }
      setOpenMenuId(null);
    }
  };

  const handleDeleteCategory = async (category: ExpenseCategory) => {
    setCategoryError(null);
    setDeletingCategoryId(category.id);

    const result = await deleteCategory(category.id);

    setDeletingCategoryId(null);

    if (!result.success) {
      setCategoryError(result.error || 'Errore durante l\'eliminazione');
    }
  };

  const handleUpdateCategoryIcon = async (categoryId: string, icon: string) => {
    setCategoryError(null);
    setUpdatingIconCategoryId(categoryId);

    const result = await updateCategory(categoryId, { icon });

    setUpdatingIconCategoryId(null);
    setEditingIconCategoryId(null);

    if (!result.success) {
      setCategoryError(result.error || 'Errore durante la modifica');
    }
  };

  const handleStartEditName = (category: ExpenseCategory) => {
    setEditingNameCategoryId(category.id);
    setEditingNameValue(category.name);
    setCategoryError(null);
  };

  const handleCancelEditName = () => {
    setEditingNameCategoryId(null);
    setEditingNameValue('');
  };

  const handleSaveCategoryName = async (categoryId: string) => {
    if (!editingNameValue.trim()) {
      setCategoryError('Il nome della categoria non può essere vuoto');
      return;
    }

    setCategoryError(null);
    setUpdatingNameCategoryId(categoryId);

    const result = await updateCategory(categoryId, { name: editingNameValue.trim() });

    setUpdatingNameCategoryId(null);

    if (result.success) {
      setEditingNameCategoryId(null);
      setEditingNameValue('');
    } else if (result.mergeRequired && result.targetCategory) {
      // Ask for merge confirmation
      setPendingMerge({ sourceId: categoryId, targetCategory: result.targetCategory });
    } else {
      setCategoryError(result.error || 'Errore durante la modifica');
    }
  };

  const handleConfirmMerge = async () => {
    if (!pendingMerge) return;

    setCategoryError(null);
    setUpdatingNameCategoryId(pendingMerge.sourceId);

    const result = await mergeCategories(pendingMerge.sourceId, pendingMerge.targetCategory.id);

    setUpdatingNameCategoryId(null);
    setPendingMerge(null);
    setEditingNameCategoryId(null);
    setEditingNameValue('');

    if (!result.success) {
      setCategoryError(result.error || 'Errore durante la fusione');
    }
  };

  const handleCancelMerge = () => {
    setPendingMerge(null);
  };

  const formatCurrency = (amount: number) => {
    if (hideAmounts) return '€ ••••••';
    return `€ ${amount.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // Custom tooltip for chart
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg p-3 shadow-lg">
          <p className="text-gray-400 text-xs mb-1">{label}</p>
          <p className="text-red-400 font-semibold">
            € {payload[0].value.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </p>
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento uscite...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorRetry error={error} onRetry={reload} isLoading={loading} />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Uscite</h1>
          <p className="text-gray-400 text-sm mt-1">Gestisci le tue spese mensili</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCategoryManager(true)}
            className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
            title="Gestisci categorie"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            onClick={() => setHideAmounts(!hideAmounts)}
            className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
            title={hideAmounts ? 'Mostra importi' : 'Nascondi importi'}
          >
            {hideAmounts ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#1a1a1a] hover:bg-zinc-800 border border-gray-700 text-white font-medium rounded-lg transition-colors"
            title="Importa da CSV"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Importa CSV</span>
          </button>
          <button
            onClick={() => {
              setEditingExpense(null);
              setShowExpenseModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-400 text-white font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nuova Uscita</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Current Month Total */}
        <div className="bg-gradient-to-br from-red-500/20 to-red-500/5 border border-red-500/30 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5 text-red-500" />
            </div>
            <span className="text-gray-400 text-sm">Uscite Mese Corrente</span>
          </div>
          <p className="text-2xl font-bold text-white">{formatCurrency(currentMonthTotal)}</p>
          {monthlyChange !== 0 && (
            <div className={`flex items-center gap-1 mt-2 text-sm ${monthlyChange <= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {monthlyChange <= 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
              <span>{monthlyChange >= 0 ? '+' : ''}{monthlyChange.toFixed(1)}% vs mese scorso</span>
            </div>
          )}
        </div>

        {/* Previous Month */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center">
              <Calendar className="w-5 h-5 text-gray-400" />
            </div>
            <span className="text-gray-400 text-sm">Mese Precedente</span>
          </div>
          <p className="text-2xl font-bold text-white">{formatCurrency(previousMonthTotal)}</p>
        </div>
      </div>

      {/* Yearly Summary */}
      {yearlySummary.length > 0 && (
        <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-red-500" />
            <h3 className="text-white font-medium">Riepilogo Annuale</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {yearlySummary.map(({ year, total, count }) => (
              <div key={year} className="bg-[#1a1a1a] border border-gray-800 rounded-lg p-3">
                <p className="text-gray-400 text-xs mb-1">{year}</p>
                <p className="text-white font-semibold text-sm">{formatCurrency(total)}</p>
                <p className="text-gray-500 text-xs mt-1">{count} {count === 1 ? 'uscita' : 'uscite'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Breakdown with Month Filter */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h3 className="text-white font-medium">Ripartizione per Categoria</h3>
          <select
            value={breakdownMonth}
            onChange={(e) => setBreakdownMonth(e.target.value)}
            className="px-3 py-1.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
          >
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {expensesByCategory.data.length > 0 ? (
          <div className="space-y-3">
            {expensesByCategory.data.map(({ category, total, count }) => {
              const percentage = expensesByCategory.total > 0 ? (total / expensesByCategory.total) * 100 : 0;
              return (
                <div key={category.id} className="flex items-center gap-3">
                  <span className="text-xl w-8">{category.icon}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-white">{category.name}</span>
                      <span className="text-sm text-gray-400">
                        {formatCurrency(total)} ({count})
                      </span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-red-500 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="pt-3 border-t border-gray-800 flex justify-between text-sm">
              <span className="text-gray-400">Totale</span>
              <span className="text-white font-medium">{formatCurrency(expensesByCategory.total)}</span>
            </div>
          </div>
        ) : (
          <p className="text-gray-500 text-sm text-center py-4">Nessuna uscita per questo mese</p>
        )}
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Cerca per categoria, banca, nota..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              handleFilterChange();
            }}
            className="w-full pl-10 pr-4 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-500 transition-colors text-sm"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterMonth}
            onChange={(e) => {
              setFilterMonth(e.target.value);
              handleFilterChange();
            }}
            className="px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
          >
            <option value="current">Mese Corrente</option>
            <option value="previous">Mese Scorso</option>
            <option value="all">Tutti</option>
          </select>
          <select
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value);
              handleFilterChange();
            }}
            className="px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
          >
            <option value="all">Tutte le categorie</option>
            {[...categories].sort((a, b) => a.name.localeCompare(b.name, 'it')).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon} {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Expenses List */}
      {filteredExpenses.length === 0 ? (
        <div className="bg-[#111] border border-gray-800 rounded-xl p-8 text-center">
          <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <ArrowDownLeft className="w-8 h-8 text-gray-600" />
          </div>
          <h3 className="text-lg font-medium text-white mb-2">
            {expenses.length === 0 ? 'Nessuna uscita' : 'Nessun risultato'}
          </h3>
          <p className="text-gray-400 text-sm mb-4">
            {expenses.length === 0
              ? 'Aggiungi la tua prima uscita per iniziare a tracciare le tue spese'
              : 'Prova a modificare i filtri di ricerca'}
          </p>
          {expenses.length === 0 && (
            <button
              onClick={() => {
                setEditingExpense(null);
                setShowExpenseModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-400 text-white font-medium rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Aggiungi Uscita
            </button>
          )}
        </div>
      ) : (
        <div className="bg-[#111] border border-gray-800 rounded-xl overflow-hidden">
          <div className="divide-y divide-gray-800">
            {paginatedExpenses.map((expense) => (
              <div key={expense.id} className="p-4 flex items-center justify-between hover:bg-zinc-900/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="w-10 h-10 bg-[#1a1a1a] rounded-lg flex items-center justify-center text-xl">
                      {expense.category?.icon || '🛒'}
                    </div>
                    {expense.is_imported && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center" title="Importato da CSV">
                        <FileText className="w-2.5 h-2.5 text-white" />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-white font-medium">{expense.category?.name || 'Categoria'}</p>
                      {expense.is_imported && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-blue-500/20 text-blue-400 rounded font-medium">
                          CSV
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>{formatDate(expense.date)}</span>
                      <span>•</span>
                      <span>{expense.bank?.icon} {expense.bank?.name || 'Nessuna banca'}</span>
                      {expense.note && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-[150px]">{expense.note}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-red-400 font-semibold">-{formatCurrency(expense.amount)}</p>
                  {/* Menu */}
                  <div className="relative">
                    <button
                      onClick={() => setOpenMenuId(openMenuId === expense.id ? null : expense.id)}
                      className="p-1 text-gray-400 hover:text-white transition-colors"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>
                    {openMenuId === expense.id && (
                      <div className="absolute right-0 mt-1 w-36 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-lg overflow-hidden z-10">
                        <button
                          onClick={() => {
                            setEditingExpense(expense);
                            setShowExpenseModal(true);
                            setOpenMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-zinc-800 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                          Modifica
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(expense)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-zinc-800 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          Elimina
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800 bg-zinc-900/50">
              <p className="text-xs text-gray-500">
                {filteredExpenses.length} {filteredExpenses.length === 1 ? 'uscita' : 'uscite'} • Pagina {currentPage} di {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className={`p-1.5 rounded-md transition-colors ${
                    currentPage === 1
                      ? 'text-gray-600 cursor-not-allowed'
                      : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`w-7 h-7 text-xs font-medium rounded-md transition-colors ${
                          currentPage === pageNum
                            ? 'bg-red-500 text-white'
                            : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className={`p-1.5 rounded-md transition-colors ${
                    currentPage === totalPages
                      ? 'text-gray-600 cursor-not-allowed'
                      : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Expense Chart - At the bottom */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-red-500" />
            <h3 className="text-white font-medium">Andamento Uscite</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Category filter for chart */}
            <select
              value={chartCategory}
              onChange={(e) => setChartCategory(e.target.value)}
              className="px-3 py-1.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
            >
              <option value="all">Tutte le categorie</option>
              {[...categories].sort((a, b) => a.name.localeCompare(b.name, 'it')).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {cat.name}
                </option>
              ))}
            </select>
            {/* Timeframe buttons */}
            <div className="flex rounded-lg overflow-hidden border border-gray-700">
              {(['3', '6', '12', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setChartTimeframe(tf)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    chartTimeframe === tf
                      ? 'bg-red-500 text-white'
                      : 'bg-[#1a1a1a] text-gray-400 hover:text-white'
                  }`}
                >
                  {tf === 'all' ? 'Tutto' : `${tf}M`}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                axisLine={{ stroke: '#333' }}
                tickLine={false}
                interval={chartTimeframe === '12' || chartTimeframe === 'all' ? 1 : 0}
              />
              <YAxis
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) => `€${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`}
                width={50}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#ef4444"
                strokeWidth={2}
                fill="url(#colorExpense)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {chartCategory !== 'all' && (
          <p className="text-xs text-gray-500 mt-2 text-center">
            Filtrando per: {categories.find(c => c.id === chartCategory)?.icon} {categories.find(c => c.id === chartCategory)?.name}
          </p>
        )}
      </div>

      {/* Expense Modal */}
      <ExpenseModal
        isOpen={showExpenseModal}
        onClose={() => {
          setShowExpenseModal(false);
          setEditingExpense(null);
        }}
        onSubmit={editingExpense ? handleUpdateExpense : handleCreateExpense}
        onCreateCategory={createCategory}
        expense={editingExpense}
        categories={categories}
        banks={activeBanks}
      />

      {/* Import CSV Modal */}
      <ImportCsvModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={importFromCsv}
        parseCsv={parseCsv}
        banks={activeBanks}
      />

      {/* Category Manager Modal */}
      {showCategoryManager && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowCategoryManager(false)} />
          <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-800">
              <h2 className="text-lg font-semibold text-white">Gestione Categorie</h2>
              <button
                onClick={() => {
                  setShowCategoryManager(false);
                  setCategoryError(null);
                }}
                className="p-1 text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4">
              {categoryError && (
                <div className="p-3 mb-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  {categoryError}
                </div>
              )}

              {/* Merge Confirmation Dialog */}
              {pendingMerge && (
                <div className="p-4 mb-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                  <p className="text-yellow-400 text-sm mb-3">
                    Esiste già una categoria "{pendingMerge.targetCategory.name}".
                    Vuoi unire le due categorie? Tutte le uscite della categoria corrente
                    verranno spostate in "{pendingMerge.targetCategory.name}".
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleCancelMerge}
                      className="flex-1 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
                    >
                      Annulla
                    </button>
                    <button
                      onClick={handleConfirmMerge}
                      className="flex-1 px-3 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-medium rounded-lg transition-colors"
                    >
                      Unisci Categorie
                    </button>
                  </div>
                </div>
              )}

              {/* All Categories - sorted alphabetically */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-3">Categorie ({categories.length})</h3>
                <div className="space-y-2">
                  {[...categories].sort((a, b) => a.name.localeCompare(b.name, 'it')).map((cat) => {
                    const isProtected = cat.name === PROTECTED_CATEGORY_NAME;
                    return (
                      <div key={cat.id} className="bg-[#1a1a1a] rounded-lg overflow-hidden">
                        <div className="flex items-center justify-between p-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <button
                              onClick={() => setEditingIconCategoryId(editingIconCategoryId === cat.id ? null : cat.id)}
                              disabled={updatingIconCategoryId === cat.id}
                              className="w-9 h-9 flex-shrink-0 text-xl bg-[#0a0a0a] rounded-lg flex items-center justify-center hover:bg-red-500/20 hover:ring-1 hover:ring-red-500 transition-all disabled:opacity-50"
                              title="Modifica icona"
                            >
                              {updatingIconCategoryId === cat.id ? (
                                <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                cat.icon
                              )}
                            </button>
                            {editingNameCategoryId === cat.id && !isProtected ? (
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <input
                                  type="text"
                                  value={editingNameValue}
                                  onChange={(e) => setEditingNameValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveCategoryName(cat.id);
                                    if (e.key === 'Escape') handleCancelEditName();
                                  }}
                                  className="flex-1 min-w-0 px-2 py-1 bg-[#0a0a0a] border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-red-500"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSaveCategoryName(cat.id)}
                                  disabled={updatingNameCategoryId === cat.id}
                                  className="p-1 text-red-400 hover:text-red-300 disabled:opacity-50"
                                  title="Salva"
                                >
                                  {updatingNameCategoryId === cat.id ? (
                                    <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </button>
                                <button
                                  onClick={handleCancelEditName}
                                  className="p-1 text-gray-400 hover:text-white"
                                  title="Annulla"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                {isProtected ? (
                                  <span className="text-white truncate">{cat.name}</span>
                                ) : (
                                  <button
                                    onClick={() => handleStartEditName(cat)}
                                    className="text-white hover:text-red-400 transition-colors text-left truncate"
                                    title="Clicca per rinominare"
                                  >
                                    {cat.name}
                                  </button>
                                )}
                                {isProtected && (
                                  <span className="px-1.5 py-0.5 text-[10px] bg-yellow-500/20 text-yellow-400 rounded font-medium flex-shrink-0">
                                    Protetta
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          {!isProtected && (
                            <button
                              onClick={() => handleDeleteCategory(cat)}
                              disabled={deletingCategoryId === cat.id}
                              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors disabled:opacity-50 flex-shrink-0 ml-2"
                              title="Elimina categoria"
                            >
                              {deletingCategoryId === cat.id ? (
                                <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                        {/* Icon Picker */}
                        {editingIconCategoryId === cat.id && (
                          <div className="px-3 pb-3 pt-1 border-t border-gray-800">
                            <p className="text-xs text-gray-500 mb-2">Seleziona nuova icona:</p>
                            <div className="flex flex-wrap gap-1">
                              {CATEGORY_ICONS.map((icon) => (
                                <button
                                  key={icon}
                                  type="button"
                                  onClick={() => handleUpdateCategoryIcon(cat.id, icon)}
                                  className={`w-8 h-8 text-sm rounded flex items-center justify-center transition-colors ${
                                    cat.icon === icon
                                      ? 'bg-red-500/20 border border-red-500'
                                      : 'bg-[#0a0a0a] border border-gray-700 hover:border-red-500'
                                  }`}
                                >
                                  {icon}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  La categoria "{PROTECTED_CATEGORY_NAME}" e le categorie con transazioni non possono essere eliminate
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

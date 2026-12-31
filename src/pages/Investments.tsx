import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  PieChart,
  MoreVertical,
  Pencil,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Upload,
  RefreshCw,
  DollarSign,
  X as XIcon,
  Eye,
  EyeOff,
  Clock,
  CheckCircle,
  Coins,
} from 'lucide-react';
import { PieChart as RechartsPieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useInvestments } from '../hooks/useInvestments';
import { useBanks } from '../hooks/useBanks';
import { InvestmentModal } from '../components/investments/InvestmentModal';
import { UpdatePriceModal } from '../components/investments/UpdatePriceModal';
import { ClosePositionModal } from '../components/investments/ClosePositionModal';
import { AddTransactionModal } from '../components/investments/AddTransactionModal';
import { ImportCsvModal } from '../components/investments/ImportCsvModal';
import { SyncPricesModal } from '../components/investments/SyncPricesModal';
import { AddDividendModal } from '../components/investments/AddDividendModal';
import { DividendsListModal } from '../components/investments/DividendsListModal';
import { DividendsSection } from '../components/investments/DividendsSection';
import { ImportDividendsCsvModal } from '../components/investments/ImportDividendsCsvModal';
import { TransactionsListModal } from '../components/investments/TransactionsListModal';
import { RebalancingSection } from '../components/investments/RebalancingSection';
import { ErrorRetry } from '../components/ErrorRetry';
import { showMessage } from '../lib/dialog';
import type { Investment, InvestmentCategory, InvestmentDividend, InvestmentTransaction } from '../types/investment';
import { getCategoryLabel, getCategoryIcon, getStatusLabel, getStatusColor, INVESTMENT_CATEGORIES } from '../types/investment';

const ITEMS_PER_PAGE = 10;

const CHART_COLORS = [
  '#10B981', // emerald-500
  '#3B82F6', // blue-500
  '#F59E0B', // amber-500
  '#EF4444', // red-500
  '#8B5CF6', // violet-500
  '#EC4899', // pink-500
  '#06B6D4', // cyan-500
  '#84CC16', // lime-500
  '#F97316', // orange-500
  '#6366F1', // indigo-500
];

export const Investments: React.FC = () => {
  const {
    investments,
    openInvestments,
    closedInvestments,
    loading,
    error,
    totalInvested,
    totalCurrentValue,
    totalUnrealizedPnl,
    totalUnrealizedPnlPercent,
    totalRealizedPnl,
    totalFees,
    totalDividendsGross,
    totalDividendsNet,
    totalDividendsTax,
    investmentsByCategory,
    bestPerformer,
    isSheetConfigured: isSheetConfiguredFromHook,
    lastSyncTime,
    createInvestment,
    updateInvestment,
    deleteInvestment,
    addTransaction,
    closePosition,
    updatePrice,
    addDividend,
    deleteDividend,
    updateTransaction,
    deleteTransaction,
    importFromCsv,
    importDividendsFromCsv,
    refreshInvestments,
    reload,
  } = useInvestments();

  const { banks } = useBanks();

  // UI State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [showUpdatePriceModal, setShowUpdatePriceModal] = useState(false);
  const [showClosePositionModal, setShowClosePositionModal] = useState(false);
  const [showAddTransactionModal, setShowAddTransactionModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showAddDividendModal, setShowAddDividendModal] = useState(false);
  const [showDividendsListModal, setShowDividendsListModal] = useState(false);
  const [showImportDividendsModal, setShowImportDividendsModal] = useState(false);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [selectedInvestment, setSelectedInvestment] = useState<(Investment & { dividends?: InvestmentDividend[] }) | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<InvestmentCategory | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'closed'>('open');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [hideAmounts, setHideAmounts] = useState(false);

  // Filter investments
  const filteredInvestments = useMemo(() => {
    let result = investments;

    // Filter by status
    if (filterStatus === 'open') {
      result = result.filter(i => i.status === 'open' || i.status === 'partial');
    } else if (filterStatus === 'closed') {
      result = result.filter(i => i.status === 'closed');
    }

    // Filter by category
    if (filterCategory !== 'all') {
      result = result.filter(i => i.category === filterCategory);
    }

    // Filter by search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(i =>
        i.asset_name.toLowerCase().includes(query) ||
        i.isin_ticker.toLowerCase().includes(query) ||
        (i.broker && i.broker.toLowerCase().includes(query))
      );
    }

    return result;
  }, [investments, filterStatus, filterCategory, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filteredInvestments.length / ITEMS_PER_PAGE);
  const paginatedInvestments = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredInvestments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredInvestments, currentPage]);

  // Reset page on filter change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategory, filterStatus]);

  // Chart data - by category
  const chartData = useMemo(() => {
    return investmentsByCategory.map((item, index) => ({
      name: getCategoryLabel(item.category),
      value: item.totalValue,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }));
  }, [investmentsByCategory]);

  // Chart data - individual assets
  const assetAllocationData = useMemo(() => {
    return openInvestments
      .filter(inv => (inv.current_value || 0) > 0)
      .map((inv, index) => ({
        name: inv.asset_name,
        ticker: inv.isin_ticker,
        value: inv.current_value || 0,
        percent: totalCurrentValue > 0 ? ((inv.current_value || 0) / totalCurrentValue) * 100 : 0,
        color: CHART_COLORS[index % CHART_COLORS.length],
        category: inv.category,
      }))
      .sort((a, b) => b.value - a.value);
  }, [openInvestments, totalCurrentValue]);

  // Handlers
  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const result = await deleteInvestment(id);
    setDeletingId(null);
    setOpenMenuId(null);
    if (!result.success) {
      void showMessage(result.error || 'Errore nell\'eliminazione');
    }
  };

  const openEditModal = (investment: Investment) => {
    setEditingInvestment(investment);
    setShowCreateModal(true);
    setOpenMenuId(null);
  };

  const openPriceModal = (investment: Investment) => {
    setSelectedInvestment(investment);
    setShowUpdatePriceModal(true);
    setOpenMenuId(null);
  };

  const openCloseModal = (investment: Investment) => {
    setSelectedInvestment(investment);
    setShowClosePositionModal(true);
    setOpenMenuId(null);
  };

  const openTransactionModal = (investment: Investment) => {
    setSelectedInvestment(investment);
    setShowAddTransactionModal(true);
    setOpenMenuId(null);
  };

  const openDividendsModal = (investment: Investment & { dividends?: InvestmentDividend[] }) => {
    setSelectedInvestment(investment);
    setShowDividendsListModal(true);
    setOpenMenuId(null);
  };

  const openTransactionsModal = (investment: Investment & { transactions?: InvestmentTransaction[] }) => {
    setSelectedInvestment(investment as Investment & { dividends?: InvestmentDividend[] });
    setShowTransactionsModal(true);
    setOpenMenuId(null);
  };

  const openAddDividendModal = (investment?: Investment & { dividends?: InvestmentDividend[] }) => {
    if (investment) {
      setSelectedInvestment(investment);
    }
    setShowDividendsListModal(false);
    setShowAddDividendModal(true);
  };

  const formatCurrency = (value: number) => {
    if (hideAmounts) return '***';
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatLastSync = (date: Date | null) => {
    if (!date) return 'Mai';
    return date.toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento investimenti...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorRetry error={error} onRetry={reload} isLoading={loading} />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Investimenti</h1>
          <p className="text-gray-400 text-xs sm:text-sm mt-1">
            Gestisci il tuo portafoglio di investimenti
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
          <button
            onClick={() => setHideAmounts(!hideAmounts)}
            className="p-2 text-gray-400 hover:text-white transition-colors flex-shrink-0"
            title={hideAmounts ? 'Mostra importi' : 'Nascondi importi'}
          >
            {hideAmounts ? <EyeOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Eye className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
          <button
            onClick={refreshInvestments}
            className="p-2 text-gray-400 hover:text-white transition-colors flex-shrink-0"
            title="Aggiorna"
          >
            <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            onClick={() => setShowSyncModal(true)}
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-sm font-semibold rounded-lg transition-colors flex-shrink-0 ${
              isSheetConfiguredFromHook
                ? 'bg-blue-500 hover:bg-blue-400 text-white'
                : 'bg-gray-800 hover:bg-gray-700 text-gray-400'
            }`}
            title={isSheetConfiguredFromHook ? 'Sincronizza prezzi da Google Fogli' : 'Configura Google Fogli nelle impostazioni'}
          >
            <RefreshCw className="w-4 h-4" />
            <span className="hidden sm:inline">Sincronizza</span>
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-sm bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors flex-shrink-0"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Importa CSV</span>
          </button>
          <button
            onClick={() => {
              setEditingInvestment(null);
              setShowCreateModal(true);
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-sm bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg transition-colors flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xs:inline">Nuovo</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        {/* Total Invested */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-1.5 sm:p-2 bg-blue-500/10 rounded-lg flex-shrink-0">
              <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-sm text-gray-400">Investito</p>
              <p className="text-sm sm:text-xl font-bold text-white truncate">{formatCurrency(totalInvested)}</p>
            </div>
          </div>
        </div>

        {/* Current Value */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-1.5 sm:p-2 bg-emerald-500/10 rounded-lg flex-shrink-0">
              <PieChart className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-sm text-gray-400">Valore</p>
              <p className="text-sm sm:text-xl font-bold text-white truncate">{formatCurrency(totalCurrentValue)}</p>
            </div>
          </div>
        </div>

        {/* Unrealized P&L */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className={`p-1.5 sm:p-2 rounded-lg flex-shrink-0 ${totalUnrealizedPnl >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
              {totalUnrealizedPnl >= 0 ? (
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-red-500" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-sm text-gray-400">Gain/Loss</p>
              <p className={`text-sm sm:text-xl font-bold truncate ${totalUnrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {totalUnrealizedPnl >= 0 ? '+' : ''}{formatCurrency(totalUnrealizedPnl)}
              </p>
            </div>
          </div>
        </div>

        {/* ROI */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className={`p-1.5 sm:p-2 rounded-lg flex-shrink-0 ${totalUnrealizedPnlPercent >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
              {totalUnrealizedPnlPercent >= 0 ? (
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-red-500" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-sm text-gray-400">ROI %</p>
              <p className={`text-sm sm:text-xl font-bold ${totalUnrealizedPnlPercent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {totalUnrealizedPnlPercent >= 0 ? '+' : ''}{hideAmounts ? '***' : totalUnrealizedPnlPercent.toFixed(2)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Investments List */}
        <div className="lg:col-span-2 space-y-3 sm:space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca investimento..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#111] border border-gray-800 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Filters Row */}
            <div className="flex gap-2 sm:gap-3">
              {/* Status Filter */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'all' | 'open' | 'closed')}
                className="flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm bg-[#111] border border-gray-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="open">Aperte</option>
                <option value="closed">Chiuse</option>
                <option value="all">Tutte</option>
              </select>

              {/* Category Filter */}
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value as InvestmentCategory | 'all')}
                className="flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm bg-[#111] border border-gray-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="all">Categorie</option>
                {INVESTMENT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.icon} {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* List */}
          {filteredInvestments.length === 0 ? (
            <div className="bg-[#111] border border-gray-800 rounded-xl p-8 text-center">
              <PieChart className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">
                {investments.length === 0
                  ? 'Nessun investimento registrato. Aggiungi il tuo primo investimento!'
                  : 'Nessun investimento trovato con i filtri selezionati.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {paginatedInvestments.map((investment) => {
                const isGain = (investment.unrealized_pnl || 0) >= 0;
                const isOpen = investment.status === 'open' || investment.status === 'partial';

                return (
                  <div
                    key={investment.id}
                    className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4 hover:border-gray-700 transition-colors cursor-pointer"
                    onClick={() => openTransactionsModal(investment as Investment & { transactions?: InvestmentTransaction[] })}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 sm:gap-3 flex-1 min-w-0">
                        <div className="text-xl sm:text-2xl flex-shrink-0">{getCategoryIcon(investment.category)}</div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <h3 className="font-medium text-white text-sm sm:text-base truncate">{investment.asset_name}</h3>
                            <span className={`px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs rounded-full flex-shrink-0 ${getStatusColor(investment.status)}`}>
                              {getStatusLabel(investment.status)}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-gray-500 truncate">{investment.isin_ticker}</p>
                          <p className="text-[10px] sm:text-xs text-gray-600 mt-0.5 sm:mt-1 truncate">
                            {getCategoryLabel(investment.category)}
                            {investment.broker && ` | ${investment.broker}`}
                          </p>
                          {isOpen && (
                            <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5 sm:mt-1">
                              {investment.total_quantity} unita @ {formatCurrency(investment.average_price || 0)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2 sm:gap-4 flex-shrink-0">
                        <div className="text-right">
                          {isOpen ? (
                            <>
                              <p className="font-semibold text-white text-sm sm:text-base">{formatCurrency(investment.current_value || 0)}</p>
                              <div className={`flex items-center justify-end gap-1 mt-0.5 sm:mt-1 ${isGain ? 'text-emerald-400' : 'text-red-400'}`}>
                                {isGain ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                <span className="text-[10px] sm:text-xs font-medium">
                                  {isGain ? '+' : ''}{formatCurrency(investment.unrealized_pnl || 0)}
                                  {!hideAmounts && ` (${isGain ? '+' : ''}${(investment.unrealized_pnl_percent || 0).toFixed(1)}%)`}
                                </span>
                              </div>
                            </>
                          ) : (
                            <>
                              <p className="text-[10px] sm:text-sm text-gray-400">P&L Realizzato</p>
                              <p className={`text-sm sm:text-base font-semibold ${(investment.realized_pnl || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                {(investment.realized_pnl || 0) >= 0 ? '+' : ''}{formatCurrency(investment.realized_pnl || 0)}
                              </p>
                            </>
                          )}
                        </div>

                        {/* Actions Menu */}
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setOpenMenuId(openMenuId === investment.id ? null : investment.id)}
                            className="p-1 text-gray-400 hover:text-white transition-colors"
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>

                          {openMenuId === investment.id && (
                            <div className="absolute right-0 mt-1 w-48 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl z-10 overflow-hidden">
                              {isOpen && (
                                <>
                                  <button
                                    onClick={() => openPriceModal(investment)}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white hover:bg-gray-800 transition-colors"
                                  >
                                    <RefreshCw className="w-4 h-4" />
                                    Aggiorna Prezzo
                                  </button>
                                  <button
                                    onClick={() => openTransactionModal(investment)}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white hover:bg-gray-800 transition-colors"
                                  >
                                    <Plus className="w-4 h-4" />
                                    Nuova Transazione
                                  </button>
                                  <button
                                    onClick={() => openCloseModal(investment)}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-amber-400 hover:bg-amber-500/10 transition-colors"
                                  >
                                    <XIcon className="w-4 h-4" />
                                    Chiudi Posizione
                                  </button>
                                </>
                              )}
                              {/* Dividendi disponibile per tutte le posizioni (aperte e chiuse) */}
                              <button
                                onClick={() => openDividendsModal(investment as Investment & { dividends?: InvestmentDividend[] })}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                              >
                                <Coins className="w-4 h-4" />
                                Dividendi
                                {(investment as Investment & { dividends?: InvestmentDividend[] }).dividends &&
                                 (investment as Investment & { dividends?: InvestmentDividend[] }).dividends!.length > 0 && (
                                  <span className="ml-auto text-xs bg-emerald-500/20 px-1.5 py-0.5 rounded">
                                    {(investment as Investment & { dividends?: InvestmentDividend[] }).dividends!.length}
                                  </span>
                                )}
                              </button>
                              <button
                                onClick={() => openEditModal(investment)}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white hover:bg-gray-800 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                                Modifica
                              </button>
                              <button
                                onClick={() => handleDelete(investment.id)}
                                disabled={deletingId === investment.id}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                              >
                                {deletingId === investment.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                                Elimina
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <p className="text-sm text-gray-500">
                    Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, filteredInvestments.length)} di {filteredInvestments.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-sm text-gray-400">
                      Pagina {currentPage} di {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dividends Section */}
          <DividendsSection
            investments={investments as (Investment & { dividends?: InvestmentDividend[] })[]}
            onOpenDividendModal={openDividendsModal}
            onImportDividends={() => setShowImportDividendsModal(true)}
            hideAmounts={hideAmounts}
          />

          {/* Rebalancing Section */}
          <RebalancingSection
            investments={investments}
            totalValue={totalCurrentValue}
            hideAmounts={hideAmounts}
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-3 sm:space-y-4">
          {/* Asset Allocation Chart */}
          <div className="bg-[#111] border border-gray-800 rounded-xl p-3 sm:p-4">
            <h3 className="font-medium text-white text-sm sm:text-base mb-3 sm:mb-4">Asset Allocation</h3>
            {chartData.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                Nessun dato disponibile
              </p>
            ) : (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => formatCurrency(value)}
                        contentStyle={{
                          backgroundColor: '#1a1a1a',
                          border: '1px solid #333',
                          borderRadius: '8px',
                        }}
                      />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>

                {/* Legend */}
                <div className="space-y-2 mt-4">
                  {chartData.map((item, index) => (
                    <div key={index} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-gray-400">{item.name}</span>
                      </div>
                      <span className="text-white font-medium">
                        {formatCurrency(item.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Individual Asset Allocation */}
          {assetAllocationData.length > 0 && (
            <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
              <h3 className="font-medium text-white mb-4">Allocazione Singoli Asset</h3>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {assetAllocationData.map((asset, index) => (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-base">{getCategoryIcon(asset.category)}</span>
                        <div className="truncate">
                          <span className="text-white">{asset.name}</span>
                          <span className="text-gray-500 text-xs ml-1">({asset.ticker})</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <span className="text-white font-medium">{hideAmounts ? '***' : asset.percent.toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className="w-full bg-gray-800 rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all duration-300"
                        style={{
                          width: `${asset.percent}%`,
                          backgroundColor: asset.color,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{getCategoryLabel(asset.category)}</span>
                      <span>{formatCurrency(asset.value)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats */}
          <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
            <h3 className="font-medium text-white mb-4">Statistiche</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Posizioni Aperte</span>
                <span className="text-white">{openInvestments.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Posizioni Chiuse</span>
                <span className="text-white">{closedInvestments.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">P&L Realizzato Totale</span>
                <span className={totalRealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {totalRealizedPnl >= 0 ? '+' : ''}{formatCurrency(totalRealizedPnl)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Commissioni Totali</span>
                <span className="text-white">{formatCurrency(totalFees)}</span>
              </div>
            </div>
          </div>

          {/* Sync Status */}
          {isSheetConfiguredFromHook && (
            <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-blue-400" />
                <h3 className="font-medium text-white">Sincronizzazione Prezzi</h3>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Google Sheet</span>
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle className="w-3 h-3" />
                    Configurato
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Ultima sync</span>
                  <span className="text-white">{formatLastSync(lastSyncTime)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Best Performer */}
          {bestPerformer && (
            <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
              <h3 className="font-medium text-white mb-3">Migliore Performance</h3>
              <div className="flex items-center gap-3">
                <div className="text-2xl">{getCategoryIcon(bestPerformer.category)}</div>
                <div className="flex-1">
                  <p className="text-white font-medium">{bestPerformer.asset_name}</p>
                  <p className="text-xs text-gray-500">{bestPerformer.isin_ticker}</p>
                </div>
                <div className="text-right">
                  <p className="text-emerald-400 font-semibold">
                    +{hideAmounts ? '***' : (bestPerformer.unrealized_pnl_percent || 0).toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <InvestmentModal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setEditingInvestment(null);
        }}
        onSubmit={createInvestment}
        onUpdate={updateInvestment}
        investment={editingInvestment}
      />

      <UpdatePriceModal
        isOpen={showUpdatePriceModal}
        onClose={() => {
          setShowUpdatePriceModal(false);
          setSelectedInvestment(null);
        }}
        onSubmit={updatePrice}
        investment={selectedInvestment}
      />

      <ClosePositionModal
        isOpen={showClosePositionModal}
        onClose={() => {
          setShowClosePositionModal(false);
          setSelectedInvestment(null);
        }}
        onSubmit={closePosition}
        investment={selectedInvestment}
      />

      <AddTransactionModal
        isOpen={showAddTransactionModal}
        onClose={() => {
          setShowAddTransactionModal(false);
          // Reopen transactions list if we came from there
          if (selectedInvestment) {
            setShowTransactionsModal(true);
          }
        }}
        onSubmit={addTransaction}
        investment={selectedInvestment}
      />

      <ImportCsvModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={importFromCsv}
      />

      <SyncPricesModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        investments={investments}
        onUpdatePrice={updatePrice}
      />

      <AddDividendModal
        isOpen={showAddDividendModal}
        onClose={() => {
          setShowAddDividendModal(false);
          // Reopen dividends list if we came from there
          if (selectedInvestment) {
            setShowDividendsListModal(true);
          }
        }}
        onSubmit={addDividend}
        investment={selectedInvestment}
        banks={banks}
      />

      <DividendsListModal
        isOpen={showDividendsListModal}
        onClose={() => {
          setShowDividendsListModal(false);
          setSelectedInvestment(null);
        }}
        onAddDividend={() => openAddDividendModal()}
        onDeleteDividend={deleteDividend}
        investment={selectedInvestment}
      />

      <ImportDividendsCsvModal
        isOpen={showImportDividendsModal}
        onClose={() => setShowImportDividendsModal(false)}
        onImport={importDividendsFromCsv}
      />

      <TransactionsListModal
        isOpen={showTransactionsModal}
        onClose={() => {
          setShowTransactionsModal(false);
          setSelectedInvestment(null);
        }}
        onAddTransaction={() => {
          setShowTransactionsModal(false);
          setShowAddTransactionModal(true);
        }}
        onUpdateTransaction={updateTransaction}
        onDeleteTransaction={deleteTransaction}
        investment={selectedInvestment as (Investment & { transactions?: InvestmentTransaction[] }) | null}
      />

      {/* Click outside to close menu */}
      {openMenuId && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setOpenMenuId(null)}
        />
      )}
    </div>
  );
};

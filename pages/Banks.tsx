import React, { useState, useMemo } from 'react';
import {
  Plus,
  ArrowLeftRight,
  AlertTriangle,
  MoreVertical,
  Edit2,
  Archive,
  ArchiveRestore,
  Eye,
  EyeOff,
  History,
  TrendingUp,
  TrendingDown,
  Wallet,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  BarChart3,
} from 'lucide-react';
import { useBanks } from '../hooks/useBanks';
import { BankModal } from '../components/banks/BankModal';
import { TransferModal } from '../components/banks/TransferModal';
import { ErrorRetry } from '../components/ErrorRetry';
import type { Bank, CreateBankData } from '../types/bank';

export const Banks: React.FC = () => {
  const {
    activeBanks,
    archivedBanks,
    transfers,
    loading,
    error,
    totalBalance,
    lowBalanceAlerts,
    createBank,
    updateBank,
    toggleArchiveBank,
    createTransfer,
    reload,
  } = useBanks();

  const [showBankModal, setShowBankModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editingBank, setEditingBank] = useState<Bank | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [hideBalances, setHideBalances] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Transfer history state
  const [showAllTransfers, setShowAllTransfers] = useState(false); // false = 5, true = 10
  const [currentPage, setCurrentPage] = useState(1);
  const transfersPerPage = showAllTransfers ? 10 : 5;

  // Calculate pagination
  const totalPages = useMemo(() => {
    return Math.ceil(transfers.length / transfersPerPage);
  }, [transfers.length, transfersPerPage]);

  const paginatedTransfers = useMemo(() => {
    const startIndex = (currentPage - 1) * transfersPerPage;
    return transfers.slice(startIndex, startIndex + transfersPerPage);
  }, [transfers, currentPage, transfersPerPage]);

  // Sort banks by balance (descending)
  const sortedActiveBanks = useMemo(() => {
    return [...activeBanks].sort((a, b) => b.balance - a.balance);
  }, [activeBanks]);

  const sortedArchivedBanks = useMemo(() => {
    return [...archivedBanks].sort((a, b) => b.balance - a.balance);
  }, [archivedBanks]);

  // Reset to page 1 when changing view mode
  const handleToggleViewMode = () => {
    setShowAllTransfers(!showAllTransfers);
    setCurrentPage(1);
  };

  const handleCreateBank = async (data: CreateBankData) => {
    return createBank(data);
  };

  const handleUpdateBank = async (data: CreateBankData) => {
    if (!editingBank) return { success: false, error: 'Nessuna banca selezionata' };
    return updateBank(editingBank.id, data);
  };

  const formatCurrency = (amount: number) => {
    if (hideBalances) return '€ ••••••';
    return `€ ${amount.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento banche...</p>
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
          <h1 className="text-2xl font-bold text-white">Banche</h1>
          <p className="text-gray-400 text-sm mt-1">Gestisci i tuoi conti correnti</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setHideBalances(!hideBalances)}
            className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
            title={hideBalances ? 'Mostra saldi' : 'Nascondi saldi'}
          >
            {hideBalances ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setShowTransferModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span className="hidden sm:inline">Trasferisci</span>
          </button>
          <button
            onClick={() => {
              setEditingBank(null);
              setShowBankModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nuova Banca</span>
          </button>
        </div>
      </div>

      {/* Low Balance Alerts */}
      {lowBalanceAlerts.length > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
          <div className="flex items-center gap-2 text-yellow-400 mb-2">
            <AlertTriangle className="w-5 h-5" />
            <span className="font-medium">Attenzione</span>
          </div>
          <p className="text-yellow-400/80 text-sm">
            {lowBalanceAlerts.length === 1
              ? `Il conto "${lowBalanceAlerts[0].name}" ha un saldo inferiore alla soglia impostata.`
              : `${lowBalanceAlerts.length} conti hanno un saldo inferiore alla soglia impostata.`}
          </p>
        </div>
      )}

      {/* Total Balance Card */}
      <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/30 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <Wallet className="w-5 h-5 text-emerald-500" />
          </div>
          <span className="text-gray-400">Saldo Totale</span>
        </div>
        <p className="text-3xl font-bold text-white">{formatCurrency(totalBalance)}</p>
        <p className="text-sm text-gray-400 mt-1">
          {sortedActiveBanks.length} {sortedActiveBanks.length === 1 ? 'conto attivo' : 'conti attivi'}
        </p>
      </div>

      {/* Banks Grid */}
      {sortedActiveBanks.length === 0 ? (
        <div className="bg-[#111] border border-gray-800 rounded-xl p-8 text-center">
          <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <Wallet className="w-8 h-8 text-gray-600" />
          </div>
          <h3 className="text-lg font-medium text-white mb-2">Nessuna banca</h3>
          <p className="text-gray-400 text-sm mb-4">
            Aggiungi il tuo primo conto corrente per iniziare a tracciare le tue finanze
          </p>
          <button
            onClick={() => {
              setEditingBank(null);
              setShowBankModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Aggiungi Banca
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedActiveBanks.map((bank) => (
            <BankCard
              key={bank.id}
              bank={bank}
              hideBalance={hideBalances}
              formatCurrency={formatCurrency}
              isMenuOpen={openMenuId === bank.id}
              onMenuToggle={() => setOpenMenuId(openMenuId === bank.id ? null : bank.id)}
              onEdit={() => {
                setEditingBank(bank);
                setShowBankModal(true);
                setOpenMenuId(null);
              }}
              onArchive={() => {
                toggleArchiveBank(bank.id, true);
                setOpenMenuId(null);
              }}
              isLowBalance={lowBalanceAlerts.some((a) => a.id === bank.id)}
            />
          ))}
        </div>
      )}

      {/* Archived Banks */}
      {sortedArchivedBanks.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowArchived(!showArchived)}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-4"
          >
            {showArchived ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>Banche Archiviate ({sortedArchivedBanks.length})</span>
          </button>

          {showArchived && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedArchivedBanks.map((bank) => (
                <div
                  key={bank.id}
                  className="bg-[#111] border border-gray-800 rounded-xl p-4 opacity-60"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{bank.icon}</span>
                      <div>
                        <p className="font-medium text-white">{bank.name}</p>
                        <p className="text-sm text-gray-500">Archiviata</p>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleArchiveBank(bank.id, false)}
                      className="p-2 text-gray-400 hover:text-emerald-400 hover:bg-zinc-800 rounded-lg transition-colors"
                      title="Ripristina"
                    >
                      <ArchiveRestore className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transfer History - Always visible */}
      {transfers.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-white">
              <History className="w-4 h-4" />
              <span className="font-medium">Storico Trasferimenti</span>
              <span className="text-gray-500 text-sm">({transfers.length} totali)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleViewMode}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  !showAllTransfers
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-800 text-gray-400 hover:text-white'
                }`}
              >
                5
              </button>
              <button
                onClick={handleToggleViewMode}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  showAllTransfers
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-800 text-gray-400 hover:text-white'
                }`}
              >
                10
              </button>
            </div>
          </div>

          <div className="bg-[#111] border border-gray-800 rounded-xl overflow-hidden">
            <div className="divide-y divide-gray-800">
              {paginatedTransfers.map((transfer) => (
                <div key={transfer.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{transfer.from_bank?.icon || '🏦'}</span>
                      <TrendingDown className="w-4 h-4 text-red-400" />
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span className="text-lg">{transfer.to_bank?.icon || '🏦'}</span>
                    </div>
                    <div>
                      <p className="text-white text-sm">
                        {transfer.from_bank?.name || 'Banca'} → {transfer.to_bank?.name || 'Banca'}
                      </p>
                      <p className="text-gray-500 text-xs">
                        {formatDate(transfer.date)}
                        {transfer.reason && ` • ${transfer.reason}`}
                      </p>
                    </div>
                  </div>
                  <p className="font-medium text-white">{formatCurrency(transfer.amount)}</p>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800 bg-zinc-900/50">
                <p className="text-xs text-gray-500">
                  Pagina {currentPage} di {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={`p-1.5 rounded-md transition-colors ${
                      currentPage === 1
                        ? 'text-gray-600 cursor-not-allowed'
                        : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Page numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`w-7 h-7 text-xs font-medium rounded-md transition-colors ${
                          currentPage === page
                            ? 'bg-emerald-500 text-black'
                            : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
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
        </div>
      )}

      {/* Modals */}
      <BankModal
        isOpen={showBankModal}
        onClose={() => {
          setShowBankModal(false);
          setEditingBank(null);
        }}
        onSubmit={editingBank ? handleUpdateBank : handleCreateBank}
        bank={editingBank}
      />

      <TransferModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        onSubmit={createTransfer}
        banks={activeBanks}
      />
    </div>
  );
};

// Bank Card Component
interface BankCardProps {
  bank: Bank;
  hideBalance: boolean;
  formatCurrency: (amount: number) => string;
  isMenuOpen: boolean;
  onMenuToggle: () => void;
  onEdit: () => void;
  onArchive: () => void;
  isLowBalance: boolean;
}

const BankCard: React.FC<BankCardProps> = ({
  bank,
  hideBalance,
  formatCurrency,
  isMenuOpen,
  onMenuToggle,
  onEdit,
  onArchive,
  isLowBalance,
}) => {
  return (
    <div
      className={`bg-[#111] border rounded-xl p-4 transition-colors ${
        isLowBalance ? 'border-yellow-500/50' : 'border-gray-800 hover:border-gray-700'
      }`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#1a1a1a] rounded-xl flex items-center justify-center text-2xl">
            {bank.icon}
          </div>
          <div>
            <p className="font-medium text-white">{bank.name}</p>
            {bank.iban && (
              <p className="text-xs text-gray-500 font-mono">
                {bank.iban.replace(/(.{4})/g, '$1 ').trim()}
              </p>
            )}
          </div>
        </div>

        {/* Menu */}
        <div className="relative">
          <button
            onClick={onMenuToggle}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 mt-1 w-40 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-lg overflow-hidden z-10">
              <button
                onClick={onEdit}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-zinc-800 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                Modifica
              </button>
              <button
                onClick={onArchive}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-zinc-800 transition-colors"
              >
                <Archive className="w-4 h-4" />
                Archivia
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Balance */}
      <div>
        <p className="text-sm text-gray-400 mb-1">Saldo</p>
        <p className={`text-2xl font-bold ${bank.balance >= 0 ? 'text-white' : 'text-red-400'}`}>
          {formatCurrency(bank.balance)}
        </p>
      </div>

      {/* Low Balance Alert */}
      {isLowBalance && (
        <div className="mt-3 flex items-center gap-2 text-yellow-400 text-xs">
          <AlertTriangle className="w-3 h-3" />
          <span>Sotto la soglia minima</span>
        </div>
      )}
    </div>
  );
};

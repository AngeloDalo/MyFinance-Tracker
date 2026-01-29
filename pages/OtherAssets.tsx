import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  Wallet,
  MoreVertical,
  Pencil,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Settings,
  X,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useOtherAssets } from '../hooks/useOtherAssets';
import { OtherAssetModal } from '../components/otherAssets/OtherAssetModal';
import type { OtherAsset, OtherAssetCategory, CreateOtherAssetData, UpdateOtherAssetData } from '../types/otherAsset';
import { getCategoryIcon } from '../types/otherAsset';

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

export const OtherAssets: React.FC = () => {
  const {
    assets,
    categories,
    loading,
    error,
    totalValue,
    totalGainLoss,
    gainLossPercent,
    assetsByCategory,
    uniqueCategories,
    createAsset,
    updateAsset,
    deleteAsset,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useOtherAssets();

  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<OtherAsset | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Category management
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [editingIconCategoryId, setEditingIconCategoryId] = useState<string | null>(null);
  const [updatingIconCategoryId, setUpdatingIconCategoryId] = useState<string | null>(null);
  const [editingNameCategoryId, setEditingNameCategoryId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState<string>('');
  const [updatingNameCategoryId, setUpdatingNameCategoryId] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Filter assets based on search and category
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      const matchesSearch = searchQuery
        ? asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          asset.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (asset.note && asset.note.toLowerCase().includes(searchQuery.toLowerCase()))
        : true;

      const matchesCategory = filterCategory === 'all' || asset.category === filterCategory;

      return matchesSearch && matchesCategory;
    });
  }, [assets, searchQuery, filterCategory]);

  // Pagination
  const totalPages = Math.ceil(filteredAssets.length / ITEMS_PER_PAGE);
  const paginatedAssets = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAssets.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAssets, currentPage]);

  // Reset to first page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategory]);

  // Prepare chart data
  const chartData = useMemo(() => {
    return assetsByCategory.map((item, index) => ({
      name: item.category,
      value: item.totalValue,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }));
  }, [assetsByCategory]);

  const handleCreate = async (data: CreateOtherAssetData) => {
    return await createAsset(data);
  };

  const handleUpdate = async (data: CreateOtherAssetData) => {
    if (!editingAsset) return { success: false, error: 'Nessun asset selezionato' };
    const updateData: UpdateOtherAssetData = {
      name: data.name,
      category: data.category,
      purchase_date: data.purchase_date,
      purchase_price: data.purchase_price,
      current_value: data.current_value,
      note: data.note,
    };
    return await updateAsset(editingAsset.id, updateData);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const result = await deleteAsset(id);
    setDeletingId(null);
    setOpenMenuId(null);
    if (!result.success) {
      alert(result.error || 'Errore nell\'eliminazione');
    }
  };

  const openEditModal = (asset: OtherAsset) => {
    setEditingAsset(asset);
    setShowModal(true);
    setOpenMenuId(null);
  };

  const openCreateModal = () => {
    setEditingAsset(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingAsset(null);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const calculateGainLoss = (asset: OtherAsset) => {
    const diff = asset.current_value - asset.purchase_price;
    const percent = asset.purchase_price > 0
      ? ((asset.current_value - asset.purchase_price) / asset.purchase_price) * 100
      : 0;
    return { diff, percent };
  };

  // Category management handlers
  const handleDeleteCategory = async (category: OtherAssetCategory) => {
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

  const handleStartEditName = (category: OtherAssetCategory) => {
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
    } else {
      setCategoryError(result.error || 'Errore durante la modifica');
    }
  };

  // Icons for category picker
  const CATEGORY_ICONS = [
    '🏠', '🥇', '⌚', '💎', '₿', '🖼️', '🎨', '🚗', '🏺', '📦',
    '💰', '🏦', '📈', '🎭', '🎸', '📱', '💻', '🎮', '👜', '👟',
    '🍷', '📸', '🎹', '⛵', '✈️', '🏍️', '🎺', '🎻', '🏆', '💵',
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Caricamento asset...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-emerald-500 text-black font-semibold rounded-md hover:bg-emerald-400 transition-colors"
          >
            Riprova
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Altre Attività</h1>
          <p className="text-gray-400 text-sm mt-1">
            Gestisci i tuoi asset: immobili, orologi, cripto e altro
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCategoryManager(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors"
          >
            <Settings className="w-5 h-5" />
            Categorie
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
            Nuovo Asset
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Value */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <Wallet className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Valore Totale</p>
              <p className="text-xl font-bold text-white">{formatCurrency(totalValue)}</p>
            </div>
          </div>
        </div>

        {/* Gain/Loss */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${totalGainLoss >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
              {totalGainLoss >= 0 ? (
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
            </div>
            <div>
              <p className="text-sm text-gray-400">Guadagno/Perdita</p>
              <p className={`text-xl font-bold ${totalGainLoss >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {totalGainLoss >= 0 ? '+' : ''}{formatCurrency(totalGainLoss)}
              </p>
            </div>
          </div>
        </div>

        {/* Percentage */}
        <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${gainLossPercent >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
              {gainLossPercent >= 0 ? (
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
            </div>
            <div>
              <p className="text-sm text-gray-400">Rendimento %</p>
              <p className={`text-xl font-bold ${gainLossPercent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {gainLossPercent >= 0 ? '+' : ''}{gainLossPercent.toFixed(2)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assets List */}
        <div className="lg:col-span-2 space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca asset..."
                className="w-full pl-10 pr-4 py-2 bg-[#111] border border-gray-800 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Category Filter */}
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-4 py-2 bg-[#111] border border-gray-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="all">Tutte le categorie</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryIcon(cat, categories)} {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Assets */}
          {filteredAssets.length === 0 ? (
            <div className="bg-[#111] border border-gray-800 rounded-xl p-8 text-center">
              <Wallet className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">
                {assets.length === 0
                  ? 'Nessun asset registrato. Aggiungi il tuo primo asset!'
                  : 'Nessun asset trovato con i filtri selezionati.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedAssets.map((asset) => {
                const { diff, percent } = calculateGainLoss(asset);
                const isGain = diff >= 0;

                return (
                  <div
                    key={asset.id}
                    className="bg-[#111] border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="text-2xl">{getCategoryIcon(asset.category, categories)}</div>
                        <div>
                          <h3 className="font-medium text-white">{asset.name}</h3>
                          <p className="text-sm text-gray-500">{asset.category}</p>
                          <p className="text-xs text-gray-600 mt-1">
                            Acquistato il {formatDate(asset.purchase_date)}
                          </p>
                          {asset.note && (
                            <p className="text-xs text-gray-500 mt-1 italic">{asset.note}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="text-right">
                          <p className="font-semibold text-white">{formatCurrency(asset.current_value)}</p>
                          <p className="text-xs text-gray-500">
                            Acquisto: {formatCurrency(asset.purchase_price)}
                          </p>
                          <div className={`flex items-center justify-end gap-1 mt-1 ${isGain ? 'text-emerald-400' : 'text-red-400'}`}>
                            {isGain ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : (
                              <TrendingDown className="w-3 h-3" />
                            )}
                            <span className="text-xs font-medium">
                              {isGain ? '+' : ''}{formatCurrency(diff)} ({isGain ? '+' : ''}{percent.toFixed(1)}%)
                            </span>
                          </div>
                        </div>

                        {/* Actions Menu */}
                        <div className="relative">
                          <button
                            onClick={() => setOpenMenuId(openMenuId === asset.id ? null : asset.id)}
                            className="p-1 text-gray-400 hover:text-white transition-colors"
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>

                          {openMenuId === asset.id && (
                            <div className="absolute right-0 mt-1 w-36 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl z-10 overflow-hidden">
                              <button
                                onClick={() => openEditModal(asset)}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white hover:bg-gray-800 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                                Modifica
                              </button>
                              <button
                                onClick={() => handleDelete(asset.id)}
                                disabled={deletingId === asset.id}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                              >
                                {deletingId === asset.id ? (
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
                    Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, filteredAssets.length)} di {filteredAssets.length}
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
        </div>

        {/* Chart Sidebar */}
        <div className="space-y-4">
          {/* Distribution Chart */}
          <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
            <h3 className="font-medium text-white mb-4">Distribuzione per Categoria</h3>
            {chartData.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                Nessun dato disponibile
              </p>
            ) : (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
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
                    </PieChart>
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

          {/* Category Stats */}
          <div className="bg-[#111] border border-gray-800 rounded-xl p-4">
            <h3 className="font-medium text-white mb-4">Statistiche per Categoria</h3>
            {assetsByCategory.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                Nessun dato disponibile
              </p>
            ) : (
              <div className="space-y-3">
                {assetsByCategory.map((cat) => {
                  const gainLoss = cat.totalValue - cat.totalPurchasePrice;
                  const gainLossPerc = cat.totalPurchasePrice > 0
                    ? ((cat.totalValue - cat.totalPurchasePrice) / cat.totalPurchasePrice) * 100
                    : 0;
                  const isGain = gainLoss >= 0;

                  return (
                    <div key={cat.category} className="p-3 bg-[#0a0a0a] rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-white">
                          {getCategoryIcon(cat.category, categories)} {cat.category}
                        </span>
                        <span className="text-xs text-gray-500">{cat.count} asset</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">
                          {formatCurrency(cat.totalValue)}
                        </span>
                        <span className={`text-xs ${isGain ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isGain ? '+' : ''}{gainLossPerc.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal */}
      <OtherAssetModal
        isOpen={showModal}
        onClose={closeModal}
        onSubmit={editingAsset ? handleUpdate : handleCreate}
        onCreateCategory={createCategory}
        asset={editingAsset}
        categories={categories}
      />

      {/* Click outside to close menu */}
      {openMenuId && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setOpenMenuId(null)}
        />
      )}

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
                  setEditingIconCategoryId(null);
                  setEditingNameCategoryId(null);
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

              {/* All Categories - sorted alphabetically */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-3">Categorie ({categories.length})</h3>
                <div className="space-y-2">
                  {[...categories].sort((a, b) => a.name.localeCompare(b.name, 'it')).map((cat) => {
                    // Check if category has assets
                    const assetsInCategory = assets.filter(a => a.category === cat.name).length;
                    const canDelete = assetsInCategory === 0;
                    const deleteTooltip = assetsInCategory > 0
                      ? `Non puoi eliminare: ${assetsInCategory} asset usano questa categoria`
                      : 'Elimina categoria';

                    return (
                      <div key={cat.id} className="bg-[#1a1a1a] rounded-lg overflow-hidden">
                        <div className="flex items-center justify-between p-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <button
                              onClick={() => setEditingIconCategoryId(editingIconCategoryId === cat.id ? null : cat.id)}
                              disabled={updatingIconCategoryId === cat.id}
                              className="w-9 h-9 flex-shrink-0 text-xl bg-[#0a0a0a] rounded-lg flex items-center justify-center hover:bg-emerald-500/20 hover:ring-1 hover:ring-emerald-500 transition-all disabled:opacity-50"
                              title="Modifica icona"
                            >
                              {updatingIconCategoryId === cat.id ? (
                                <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                cat.icon
                              )}
                            </button>
                            {editingNameCategoryId === cat.id ? (
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <input
                                  type="text"
                                  value={editingNameValue}
                                  onChange={(e) => setEditingNameValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveCategoryName(cat.id);
                                    if (e.key === 'Escape') handleCancelEditName();
                                  }}
                                  className="flex-1 min-w-0 px-2 py-1 bg-[#0a0a0a] border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-emerald-500"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSaveCategoryName(cat.id)}
                                  disabled={updatingNameCategoryId === cat.id}
                                  className="p-1 text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                                  title="Salva"
                                >
                                  {updatingNameCategoryId === cat.id ? (
                                    <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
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
                                <button
                                  onClick={() => handleStartEditName(cat)}
                                  className="text-white hover:text-emerald-400 transition-colors text-left truncate"
                                  title="Clicca per rinominare"
                                >
                                  {cat.name}
                                </button>
                                {assetsInCategory > 0 && (
                                  <span className="px-1.5 py-0.5 text-[10px] bg-gray-700 text-gray-400 rounded font-medium flex-shrink-0">
                                    {assetsInCategory} asset
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <button
                            onClick={() => handleDeleteCategory(cat)}
                            disabled={deletingCategoryId === cat.id || !canDelete}
                            className={`p-1.5 rounded transition-colors disabled:opacity-50 flex-shrink-0 ml-2 ${
                              canDelete
                                ? 'text-gray-400 hover:text-red-400 hover:bg-red-500/10'
                                : 'text-gray-600 cursor-not-allowed'
                            }`}
                            title={deleteTooltip}
                          >
                            {deletingCategoryId === cat.id ? (
                              <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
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
                                      ? 'bg-emerald-500/20 border border-emerald-500'
                                      : 'bg-[#0a0a0a] border border-gray-700 hover:border-emerald-500'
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
                  Le categorie con asset attivi non possono essere eliminate
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

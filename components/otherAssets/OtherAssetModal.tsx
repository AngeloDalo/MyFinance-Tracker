import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Loader2, Plus, Search, ChevronDown } from 'lucide-react';
import type { OtherAsset, OtherAssetCategory, CreateOtherAssetData, CreateOtherAssetCategoryData } from '../../types/otherAsset';

const CATEGORY_ICONS = [
  '🏠', '🥇', '⌚', '💎', '₿', '🖼️', '🎨', '🚗', '🏺', '📦',
  '💰', '🏦', '📈', '🎭', '🎸', '📱', '💻', '🎮', '👜', '👟',
  '🍷', '📸', '🎹', '⛵', '✈️', '🏍️', '🎺', '🎻', '🏆', '💵',
];

interface OtherAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateOtherAssetData) => Promise<{ success: boolean; error?: string }>;
  onCreateCategory: (data: CreateOtherAssetCategoryData) => Promise<{
    success: boolean;
    error?: string;
    category?: OtherAssetCategory;
    existingCategory?: OtherAssetCategory;
  }>;
  asset?: OtherAsset | null;
  categories: OtherAssetCategory[];
}

export const OtherAssetModal: React.FC<OtherAssetModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onCreateCategory,
  asset,
  categories,
}) => {
  const [name, setName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New category form
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('📦');
  const [creatingCategory, setCreatingCategory] = useState(false);

  // Category search and dropdown
  const [categorySearch, setCategorySearch] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  const isEditing = !!asset;

  // Filter and sort categories based on search (alphabetically A-Z)
  const filteredCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'it'));
    if (!categorySearch.trim()) return sorted;
    const search = categorySearch.toLowerCase();
    return sorted.filter(cat => cat.name.toLowerCase().includes(search));
  }, [categories, categorySearch]);

  // Get selected category data
  const selectedCategory = categories.find(c => c.name === categoryName);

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

  // Reset form when modal opens/closes or asset changes
  useEffect(() => {
    if (isOpen) {
      if (asset) {
        setName(asset.name);
        setCategoryName(asset.category);
        setPurchaseDate(asset.purchase_date);
        setPurchasePrice(asset.purchase_price.toString());
        setCurrentValue(asset.current_value.toString());
        setNote(asset.note || '');
      } else {
        const today = new Date().toISOString().split('T')[0];
        setName('');
        setCategoryName('');
        setPurchaseDate(today);
        setPurchasePrice('');
        setCurrentValue('');
        setNote('');
      }
      setError(null);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('📦');
      setCategorySearch('');
      setShowCategoryDropdown(false);
    }
  }, [isOpen, asset]);

  const handleCreateCategory = async () => {
    const trimmedName = newCategoryName.trim();

    if (!trimmedName) {
      setError('Inserisci il nome della categoria');
      return;
    }

    setCreatingCategory(true);
    setError(null);

    const result = await onCreateCategory({
      name: trimmedName,
      icon: newCategoryIcon,
    });

    setCreatingCategory(false);

    if (result.success && result.category) {
      setCategoryName(result.category.name);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('📦');
    } else if (result.existingCategory) {
      setError(`Esiste già la categoria "${result.existingCategory.name}". Selezionala dalla lista.`);
      setCategoryName(result.existingCategory.name);
      setShowNewCategory(false);
      setNewCategoryName('');
      setNewCategoryIcon('📦');
    } else {
      setError(result.error || 'Errore nella creazione della categoria');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Inserisci il nome dell\'asset');
      return;
    }

    if (!categoryName) {
      setError('Seleziona una categoria');
      return;
    }

    if (!purchaseDate) {
      setError('Seleziona la data di acquisto');
      return;
    }

    const purchasePriceNum = parseFloat(purchasePrice);
    if (isNaN(purchasePriceNum) || purchasePriceNum < 0) {
      setError('Inserisci un prezzo di acquisto valido');
      return;
    }

    const currentValueNum = parseFloat(currentValue);
    if (isNaN(currentValueNum) || currentValueNum < 0) {
      setError('Inserisci un valore attuale valido');
      return;
    }

    setLoading(true);

    const data: CreateOtherAssetData = {
      name: name.trim(),
      category: categoryName,
      purchase_date: purchaseDate,
      purchase_price: purchasePriceNum,
      current_value: currentValueNum,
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Modifica Asset' : 'Nuovo Asset'}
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

          {/* Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
              Nome *
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="es. Rolex Submariner"
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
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
                    className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors flex items-center justify-between"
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
                            className="w-full pl-9 pr-3 py-2 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 text-sm"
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
                                setCategoryName(cat.name);
                                setShowCategoryDropdown(false);
                                setCategorySearch('');
                              }}
                              className={`w-full px-4 py-2.5 text-left flex items-center gap-2 hover:bg-emerald-500/10 transition-colors ${
                                categoryName === cat.name ? 'bg-emerald-500/20 text-emerald-400' : 'text-white'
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
                <button
                  type="button"
                  onClick={() => setShowNewCategory(true)}
                  className="mt-2 flex items-center gap-1 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Nuova categoria
                </button>
              </>
            ) : (
              <div className="space-y-3 p-3 bg-[#0a0a0a] border border-gray-700 rounded-lg">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Nome categoria</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="es. Vini Pregiati"
                    className="w-full px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors text-sm"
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
                            ? 'bg-emerald-500/20 border border-emerald-500'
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
                      setNewCategoryIcon('📦');
                      setError(null);
                    }}
                    className="flex-1 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    disabled={creatingCategory}
                    className="flex-1 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-1"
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

          {/* Purchase Date */}
          <div>
            <label htmlFor="purchaseDate" className="block text-sm font-medium text-gray-300 mb-2">
              Data di Acquisto *
            </label>
            <input
              id="purchaseDate"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Purchase Price */}
          <div>
            <label htmlFor="purchasePrice" className="block text-sm font-medium text-gray-300 mb-2">
              Prezzo di Acquisto *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="purchasePrice"
                type="number"
                step="0.01"
                min="0"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Current Value */}
          <div>
            <label htmlFor="currentValue" className="block text-sm font-medium text-gray-300 mb-2">
              Valore Attuale *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
              <input
                id="currentValue"
                type="number"
                step="0.01"
                min="0"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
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
              placeholder="es. Acquistato presso gioielleria XYZ"
              rows={2}
              className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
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
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvataggio...
                </>
              ) : isEditing ? (
                'Salva Modifiche'
              ) : (
                'Aggiungi Asset'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

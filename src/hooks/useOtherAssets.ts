import { useCallback, useMemo, useState } from 'react';
import { api, attempt, errorMessage } from '../lib/api';
import { useLoader } from './useLoader';
import type {
  OtherAsset,
  OtherAssetCategory,
  CreateOtherAssetData,
  UpdateOtherAssetData,
  CreateOtherAssetCategoryData,
} from '../types/otherAsset';

export const useOtherAssets = () => {
  const [assets, setAssets] = useState<OtherAsset[]>([]);
  const [categories, setCategories] = useState<OtherAssetCategory[]>([]);

  const refresh = useCallback(async () => {
    const [categoryRows, assetRows] = await Promise.all([api.otherAssets.listCategories(), api.otherAssets.list()]);
    setCategories(categoryRows);
    setAssets(assetRows);
  }, []);

  const { loading, error, reload } = useLoader(refresh);

  const createAsset = (data: CreateOtherAssetData) => attempt(() => api.otherAssets.create(data), refresh);
  const updateAsset = (id: string, data: UpdateOtherAssetData) => attempt(() => api.otherAssets.update(id, data), refresh);
  const deleteAsset = (id: string) => attempt(() => api.otherAssets.remove(id), refresh);

  const checkCategoryExists = (name: string, excludeId?: string): OtherAssetCategory | undefined => {
    const wanted = name.trim().toLowerCase();
    return categories.find(c => c.name.toLowerCase() === wanted && c.id !== excludeId);
  };

  const createCategory = async (data: CreateOtherAssetCategoryData): Promise<{
    success: boolean;
    error?: string;
    category?: OtherAssetCategory;
    existingCategory?: OtherAssetCategory;
  }> => {
    const existingCategory = checkCategoryExists(data.name);
    if (existingCategory) {
      return { success: false, error: `Esiste già una categoria "${existingCategory.name}"`, existingCategory };
    }
    try {
      const category = await api.otherAssets.createCategory(data);
      await refresh();
      return { success: true, category };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  };

  const updateCategory = (id: string, updates: { icon?: string; name?: string }) =>
    attempt(() => api.otherAssets.updateCategory(id, updates), refresh);
  const deleteCategory = (id: string) => attempt(() => api.otherAssets.deleteCategory(id), refresh);

  // Calculate total current value
  const totalValue = useMemo(() => {
    return assets.reduce((sum, asset) => sum + asset.current_value, 0);
  }, [assets]);

  // Calculate total purchase price
  const totalPurchasePrice = useMemo(() => {
    return assets.reduce((sum, asset) => sum + asset.purchase_price, 0);
  }, [assets]);

  // Calculate total gain/loss
  const totalGainLoss = useMemo(() => {
    return totalValue - totalPurchasePrice;
  }, [totalValue, totalPurchasePrice]);

  // Calculate gain/loss percentage
  const gainLossPercent = useMemo(() => {
    if (totalPurchasePrice === 0) return 0;
    return ((totalValue - totalPurchasePrice) / totalPurchasePrice) * 100;
  }, [totalValue, totalPurchasePrice]);

  // Group assets by category
  const assetsByCategory = useMemo(() => {
    const grouped: Record<string, { category: string; totalValue: number; totalPurchasePrice: number; count: number }> = {};

    assets.forEach((asset) => {
      if (!grouped[asset.category]) {
        grouped[asset.category] = {
          category: asset.category,
          totalValue: 0,
          totalPurchasePrice: 0,
          count: 0,
        };
      }
      grouped[asset.category].totalValue += asset.current_value;
      grouped[asset.category].totalPurchasePrice += asset.purchase_price;
      grouped[asset.category].count += 1;
    });

    return Object.values(grouped).sort((a, b) => b.totalValue - a.totalValue);
  }, [assets]);

  // Get unique categories from assets (for backwards compatibility)
  const uniqueCategories = useMemo(() => {
    return [...new Set(assets.map(a => a.category))].sort();
  }, [assets]);

  return {
    assets,
    categories,
    loading,
    error,
    totalValue,
    totalPurchasePrice,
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
    checkCategoryExists,
    reload,
  };
};

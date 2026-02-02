import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type {
  OtherAsset,
  OtherAssetCategory,
  CreateOtherAssetData,
  UpdateOtherAssetData,
  CreateOtherAssetCategoryData
} from '../types/otherAsset';

export const useOtherAssets = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<OtherAsset[]>([]);
  const [categories, setCategories] = useState<OtherAssetCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh categories
  const refreshCategories = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('other_asset_categories')
        .select('*')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .order('name', { ascending: true });

      if (fetchError) throw fetchError;
      setCategories(data || []);
    } catch (err) {
      console.error('Error refreshing categories:', err);
    }
  }, [user]);

  // Refresh assets without showing loading spinner
  const refreshAssets = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('other_assets')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setAssets(data || []);
    } catch (err) {
      console.error('Error refreshing assets:', err);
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
          setAssets([]);
          setCategories([]);
        }
        return;
      }

      timeoutId = setTimeout(() => {
        if (isMounted) {
          console.warn('Assets loading timeout - stopping loader');
          setLoading(false);
          setError('Timeout nel caricamento. Verifica la connessione.');
        }
      }, 15000);

      try {
        setLoading(true);
        setError(null);

        // Fetch categories first
        const { data: categoriesData, error: categoriesError } = await supabase
          .from('other_asset_categories')
          .select('*')
          .or(`user_id.is.null,user_id.eq.${user.id}`)
          .order('name', { ascending: true });

        if (!isMounted) return;

        if (categoriesError) {
          console.error('Error fetching categories:', categoriesError);
          setCategories([]);
        } else {
          setCategories(categoriesData || []);
        }

        // Fetch assets
        const { data, error: fetchError } = await supabase
          .from('other_assets')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!isMounted) return;

        if (fetchError) {
          console.error('Error fetching assets:', fetchError);
          setError(fetchError.message);
          setAssets([]);
        } else {
          setAssets(data || []);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error loading assets:', err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
          setAssets([]);
          setCategories([]);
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

  // Create a new asset
  const createAsset = async (data: CreateOtherAssetData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: insertError } = await supabase
        .from('other_assets')
        .insert({
          user_id: user.id,
          name: data.name,
          category: data.category,
          purchase_date: data.purchase_date,
          purchase_price: data.purchase_price,
          current_value: data.current_value,
          note: data.note || null,
        });

      if (insertError) throw insertError;

      await refreshAssets();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update an asset
  const updateAsset = async (id: string, data: UpdateOtherAssetData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: updateError } = await supabase
        .from('other_assets')
        .update(data)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      await refreshAssets();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete an asset
  const deleteAsset = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: deleteError } = await supabase
        .from('other_assets')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      await refreshAssets();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Check if a category with the given name already exists
  const checkCategoryExists = (name: string, excludeId?: string): OtherAssetCategory | undefined => {
    const normalizedName = name.trim().toLowerCase();
    return categories.find(
      (c) => c.name.toLowerCase() === normalizedName && c.id !== excludeId
    );
  };

  // Create a new category
  const createCategory = async (data: CreateOtherAssetCategoryData): Promise<{
    success: boolean;
    error?: string;
    category?: OtherAssetCategory;
    existingCategory?: OtherAssetCategory;
  }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    // Check if category with same name already exists
    const existingCategory = checkCategoryExists(data.name);
    if (existingCategory) {
      return {
        success: false,
        error: `Esiste già una categoria "${existingCategory.name}"`,
        existingCategory
      };
    }

    try {
      const { data: newCategory, error: insertError } = await supabase
        .from('other_asset_categories')
        .insert({
          user_id: user.id,
          name: data.name.trim(),
          icon: data.icon,
          is_default: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      await refreshCategories();
      return { success: true, category: newCategory };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione della categoria' };
    }
  };

  // Update a category
  const updateCategory = async (
    categoryId: string,
    updates: { icon?: string; name?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    const category = categories.find(c => c.id === categoryId);
    if (!category) {
      return { success: false, error: 'Categoria non trovata' };
    }

    // If renaming, check if the new name already exists
    if (updates.name && updates.name.trim().toLowerCase() !== category.name.toLowerCase()) {
      const existingCategory = checkCategoryExists(updates.name, categoryId);
      if (existingCategory) {
        return {
          success: false,
          error: `Esiste già una categoria "${existingCategory.name}"`,
        };
      }
    }

    try {
      const updateData: { icon?: string; name?: string } = {};
      if (updates.icon) updateData.icon = updates.icon;
      if (updates.name) updateData.name = updates.name.trim();

      let query = supabase
        .from('other_asset_categories')
        .update(updateData)
        .eq('id', categoryId);

      if (!category.is_default) {
        query = query.eq('user_id', user.id);
      }

      const { error: updateError } = await query;

      if (updateError) throw updateError;

      await refreshCategories();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella modifica della categoria' };
    }
  };

  // Delete a category (only if no assets use it)
  const deleteCategory = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    const category = categories.find(c => c.id === categoryId);
    if (!category) {
      return { success: false, error: 'Categoria non trovata' };
    }

    // Check if there are any assets using this category
    const assetsUsingCategory = assets.filter(a => a.category === category.name);
    if (assetsUsingCategory.length > 0) {
      return {
        success: false,
        error: `Impossibile eliminare: ${assetsUsingCategory.length} ${assetsUsingCategory.length === 1 ? 'asset usa' : 'asset usano'} questa categoria`
      };
    }

    try {
      // For default categories (user_id is null), delete without user_id check
      let query = supabase
        .from('other_asset_categories')
        .delete()
        .eq('id', categoryId);

      // Only add user_id filter for non-default categories
      if (!category.is_default) {
        query = query.eq('user_id', user.id);
      }

      const { error: deleteError } = await query;
      if (deleteError) throw deleteError;

      await refreshCategories();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione della categoria' };
    }
  };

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

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      await Promise.all([refreshAssets(), refreshCategories()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user, refreshAssets, refreshCategories]);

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
    refreshAssets,
    refreshCategories,
    reload,
  };
};

export interface OtherAsset {
  id: string;
  user_id: string;
  name: string;
  category: string;
  purchase_date: string;
  purchase_price: number;
  current_value: number;
  note: string | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface OtherAssetCategory {
  id: string;
  user_id: string | null;
  name: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

export interface CreateOtherAssetData {
  name: string;
  category: string;
  purchase_date: string;
  purchase_price: number;
  current_value: number;
  note?: string;
}

export interface UpdateOtherAssetData {
  name?: string;
  category?: string;
  purchase_date?: string;
  purchase_price?: number;
  current_value?: number;
  note?: string;
}

export interface CreateOtherAssetCategoryData {
  name: string;
  icon: string;
}

// Default categories for fallback
export const ASSET_CATEGORIES = [
  { name: 'Arte', icon: '🎨' },
  { name: 'Collezionismo', icon: '🏺' },
  { name: 'Cripto', icon: '₿' },
  { name: 'Gioielli', icon: '💎' },
  { name: 'Immobile', icon: '🏠' },
  { name: 'NFT', icon: '🖼️' },
  { name: 'Oro/Metalli Preziosi', icon: '🥇' },
  { name: 'Orologio', icon: '⌚' },
  { name: 'Veicolo', icon: '🚗' },
  { name: 'Altro', icon: '📦' },
] as const;

export const getCategoryIcon = (categoryName: string, categories?: OtherAssetCategory[]): string => {
  // First try to find in provided categories
  if (categories) {
    const found = categories.find(c => c.name === categoryName);
    if (found) return found.icon;
  }
  // Fallback to default categories
  const defaultFound = ASSET_CATEGORIES.find(c => c.name === categoryName);
  return defaultFound?.icon || '📦';
};

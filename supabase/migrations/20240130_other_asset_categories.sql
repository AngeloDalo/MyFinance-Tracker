-- ============================================
-- OTHER ASSET CATEGORIES (Categorie Altre Attività)
-- ============================================
CREATE TABLE IF NOT EXISTS other_asset_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = predefinita
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_other_asset_categories_user_id ON other_asset_categories(user_id);

-- Enable RLS
ALTER TABLE other_asset_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies (include default categories)
CREATE POLICY "Users can view other asset categories" ON other_asset_categories
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can insert own other asset categories" ON other_asset_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own other asset categories" ON other_asset_categories
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own other asset categories" ON other_asset_categories
    FOR DELETE USING (auth.uid() = user_id);

-- Insert default categories
INSERT INTO other_asset_categories (user_id, name, icon, is_default) VALUES
    (NULL, 'Arte', '🎨', TRUE),
    (NULL, 'Collezionismo', '🏺', TRUE),
    (NULL, 'Cripto', '₿', TRUE),
    (NULL, 'Gioielli', '💎', TRUE),
    (NULL, 'Immobile', '🏠', TRUE),
    (NULL, 'NFT', '🖼️', TRUE),
    (NULL, 'Oro/Metalli Preziosi', '🥇', TRUE),
    (NULL, 'Orologio', '⌚', TRUE),
    (NULL, 'Veicolo', '🚗', TRUE),
    (NULL, 'Altro', '📦', TRUE)
ON CONFLICT DO NOTHING;

-- ============================================
-- MyFinance Tracker - Investments Module
-- Migration: 20260131_investments
-- ============================================

-- ============================================
-- 1. INVESTMENTS TABLE (Posizioni di Investimento)
-- ============================================
CREATE TABLE IF NOT EXISTS investments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    asset_name VARCHAR(200) NOT NULL,
    isin_ticker VARCHAR(50) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'azioni', 'etf', 'etn', 'obbligazioni', 'crypto',
        'fondo_pensione', 'materie_prime', 'fondi_comuni', 'reit'
    )),
    broker VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'partial')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for investments
CREATE INDEX IF NOT EXISTS idx_investments_user_id ON investments(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_isin_ticker ON investments(isin_ticker);
CREATE INDEX IF NOT EXISTS idx_investments_category ON investments(category);
CREATE INDEX IF NOT EXISTS idx_investments_status ON investments(status);

-- ============================================
-- 2. INVESTMENT TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS investment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
    transaction_type VARCHAR(10) NOT NULL CHECK (transaction_type IN ('buy', 'sell')),
    transaction_date DATE NOT NULL,
    quantity DECIMAL(18,8) NOT NULL CHECK (quantity > 0),
    price_per_unit DECIMAL(18,2) NOT NULL CHECK (price_per_unit > 0),
    total_value DECIMAL(18,2) NOT NULL,
    fees DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (fees >= 0),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for transactions
CREATE INDEX IF NOT EXISTS idx_investment_transactions_investment_id ON investment_transactions(investment_id);
CREATE INDEX IF NOT EXISTS idx_investment_transactions_date ON investment_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_investment_transactions_type ON investment_transactions(transaction_type);

-- ============================================
-- 3. INVESTMENT PRICE UPDATES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS investment_price_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
    price DECIMAL(18,2) NOT NULL CHECK (price > 0),
    update_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source VARCHAR(50) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'api'))
);

-- Indexes for price updates
CREATE INDEX IF NOT EXISTS idx_investment_price_updates_investment_id ON investment_price_updates(investment_id);
CREATE INDEX IF NOT EXISTS idx_investment_price_updates_date ON investment_price_updates(update_date);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS
ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_price_updates ENABLE ROW LEVEL SECURITY;

-- Investments policies
CREATE POLICY "Users can view own investments" ON investments
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own investments" ON investments
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own investments" ON investments
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own investments" ON investments
    FOR DELETE USING (auth.uid() = user_id);

-- Investment transactions policies (through investment ownership)
CREATE POLICY "Users can view own investment transactions" ON investment_transactions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_transactions.investment_id
            AND investments.user_id = auth.uid()
        )
    );
CREATE POLICY "Users can insert own investment transactions" ON investment_transactions
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_transactions.investment_id
            AND investments.user_id = auth.uid()
        )
    );
CREATE POLICY "Users can update own investment transactions" ON investment_transactions
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_transactions.investment_id
            AND investments.user_id = auth.uid()
        )
    );
CREATE POLICY "Users can delete own investment transactions" ON investment_transactions
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_transactions.investment_id
            AND investments.user_id = auth.uid()
        )
    );

-- Investment price updates policies (through investment ownership)
CREATE POLICY "Users can view own investment price updates" ON investment_price_updates
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_price_updates.investment_id
            AND investments.user_id = auth.uid()
        )
    );
CREATE POLICY "Users can insert own investment price updates" ON investment_price_updates
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_price_updates.investment_id
            AND investments.user_id = auth.uid()
        )
    );
CREATE POLICY "Users can delete own investment price updates" ON investment_price_updates
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_price_updates.investment_id
            AND investments.user_id = auth.uid()
        )
    );

-- ============================================
-- TRIGGERS
-- ============================================

-- Trigger to update updated_at on investments
CREATE TRIGGER update_investments_updated_at
    BEFORE UPDATE ON investments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Update net_worth_history to include investments
-- ============================================
ALTER TABLE net_worth_history
    ADD COLUMN IF NOT EXISTS total_investments DECIMAL(15,2) DEFAULT 0;

-- Comment
COMMENT ON TABLE investments IS 'Investment positions (stocks, ETFs, crypto, etc.)';
COMMENT ON TABLE investment_transactions IS 'Buy and sell transactions for investments';
COMMENT ON TABLE investment_price_updates IS 'Manual or API price updates for investments';

-- ============================================
-- MyFinance Tracker - Dividends Module
-- Migration: 20260131_dividends
-- ============================================

-- ============================================
-- INVESTMENT DIVIDENDS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS investment_dividends (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
    income_id UUID REFERENCES incomes(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL,
    ex_dividend_date DATE,
    gross_amount DECIMAL(18,2) NOT NULL CHECK (gross_amount > 0),
    tax_withheld DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (tax_withheld >= 0),
    net_amount DECIMAL(18,2) NOT NULL CHECK (net_amount > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'EUR',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for income_id
CREATE INDEX IF NOT EXISTS idx_investment_dividends_income_id ON investment_dividends(income_id);

-- ============================================
-- DEFAULT DIVIDEND INCOME CATEGORY
-- ============================================
INSERT INTO income_categories (name, icon, is_default, user_id)
VALUES ('Dividendi', '💰', true, NULL)
ON CONFLICT DO NOTHING;

-- Indexes for dividends
CREATE INDEX IF NOT EXISTS idx_investment_dividends_investment_id ON investment_dividends(investment_id);
CREATE INDEX IF NOT EXISTS idx_investment_dividends_payment_date ON investment_dividends(payment_date);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS
ALTER TABLE investment_dividends ENABLE ROW LEVEL SECURITY;

-- Dividends policies (through investment ownership)
CREATE POLICY "Users can view own investment dividends" ON investment_dividends
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_dividends.investment_id
            AND investments.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert own investment dividends" ON investment_dividends
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_dividends.investment_id
            AND investments.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update own investment dividends" ON investment_dividends
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_dividends.investment_id
            AND investments.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own investment dividends" ON investment_dividends
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM investments
            WHERE investments.id = investment_dividends.investment_id
            AND investments.user_id = auth.uid()
        )
    );

-- Comment
COMMENT ON TABLE investment_dividends IS 'Dividend payments received from investments';

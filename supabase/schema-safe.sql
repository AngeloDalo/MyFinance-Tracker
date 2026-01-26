-- ============================================
-- MyFinance Tracker - Safe Schema (IF NOT EXISTS)
-- Questo script può essere eseguito più volte senza errori
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. USER PROFILES
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    full_name TEXT,
    avatar_url TEXT,
    theme TEXT DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
    inactivity_timeout INTEGER DEFAULT 20,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. BANKS (Banche)
-- ============================================
CREATE TABLE IF NOT EXISTS banks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    iban TEXT,
    balance DECIMAL(15,2) NOT NULL DEFAULT 0,
    icon TEXT DEFAULT '🏦',
    min_balance_alert DECIMAL(15,2),
    is_archived BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_banks_user_id ON banks(user_id);

-- ============================================
-- 3. EXPENSE CATEGORIES
-- ============================================
CREATE TABLE IF NOT EXISTS expense_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_user_id ON expense_categories(user_id);

-- ============================================
-- 4. INCOME CATEGORIES
-- ============================================
CREATE TABLE IF NOT EXISTS income_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_income_categories_user_id ON income_categories(user_id);

-- ============================================
-- 5. EXPENSES
-- ============================================
CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    category_id UUID NOT NULL REFERENCES expense_categories(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    bank_id UUID NOT NULL REFERENCES banks(id),
    note TEXT,
    is_recurring BOOLEAN DEFAULT FALSE,
    attachment_url TEXT,
    loan_payment_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_category_id ON expenses(category_id);
CREATE INDEX IF NOT EXISTS idx_expenses_bank_id ON expenses(bank_id);

-- ============================================
-- 6. INCOMES
-- ============================================
CREATE TABLE IF NOT EXISTS incomes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    category_id UUID NOT NULL REFERENCES income_categories(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    bank_id UUID NOT NULL REFERENCES banks(id),
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incomes_user_id ON incomes(user_id);
CREATE INDEX IF NOT EXISTS idx_incomes_date ON incomes(date);
CREATE INDEX IF NOT EXISTS idx_incomes_category_id ON incomes(category_id);
CREATE INDEX IF NOT EXISTS idx_incomes_bank_id ON incomes(bank_id);

-- ============================================
-- 7. BANK TRANSFERS
-- ============================================
CREATE TABLE IF NOT EXISTS bank_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    from_bank_id UUID NOT NULL REFERENCES banks(id),
    to_bank_id UUID NOT NULL REFERENCES banks(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    date DATE NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_transfers_user_id ON bank_transfers(user_id);

-- ============================================
-- 8. LOANS
-- ============================================
CREATE TABLE IF NOT EXISTS loans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    institution TEXT NOT NULL,
    purpose TEXT NOT NULL,
    amount_requested DECIMAL(15,2) NOT NULL,
    total_installments INTEGER NOT NULL,
    tan DECIMAL(5,3) NOT NULL,
    taeg DECIMAL(5,3) NOT NULL,
    first_installment_date DATE NOT NULL,
    last_installment_date DATE NOT NULL,
    first_installment_amount DECIMAL(15,2) NOT NULL,
    last_installment_amount DECIMAL(15,2) NOT NULL,
    recurring_installment_amount DECIMAL(15,2) NOT NULL,
    first_interest_amount DECIMAL(15,2) NOT NULL,
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loans_user_id ON loans(user_id);

-- ============================================
-- 9. LOAN PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS loan_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    installment_number INTEGER NOT NULL,
    due_date DATE NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    interest_amount DECIMAL(15,2) NOT NULL,
    capital_amount DECIMAL(15,2) NOT NULL,
    is_paid BOOLEAN DEFAULT FALSE,
    paid_date DATE,
    bank_id UUID REFERENCES banks(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loan_payments_loan_id ON loan_payments(loan_id);

-- ============================================
-- 10. OTHER ASSETS
-- ============================================
CREATE TABLE IF NOT EXISTS other_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    purchase_date DATE NOT NULL,
    purchase_price DECIMAL(15,2) NOT NULL,
    current_value DECIMAL(15,2) NOT NULL,
    note TEXT,
    photo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_other_assets_user_id ON other_assets(user_id);

-- ============================================
-- 11. NET WORTH HISTORY
-- ============================================
CREATE TABLE IF NOT EXISTS net_worth_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_banks DECIMAL(15,2) DEFAULT 0,
    total_other_assets DECIMAL(15,2) DEFAULT 0,
    total_loans_remaining DECIMAL(15,2) DEFAULT 0,
    total_value DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_net_worth_history_user_id ON net_worth_history(user_id);
CREATE INDEX IF NOT EXISTS idx_net_worth_history_date ON net_worth_history(date);

-- ============================================
-- 12. USER ACTIONS LOG
-- ============================================
CREATE TABLE IF NOT EXISTS user_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    old_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_actions_user_id ON user_actions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_actions_created_at ON user_actions(created_at);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE loan_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE other_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE net_worth_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_actions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist and recreate
DO $$
BEGIN
    -- Profiles policies
    DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
    DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
    DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

    -- Banks policies
    DROP POLICY IF EXISTS "Users can view own banks" ON banks;
    DROP POLICY IF EXISTS "Users can insert own banks" ON banks;
    DROP POLICY IF EXISTS "Users can update own banks" ON banks;
    DROP POLICY IF EXISTS "Users can delete own banks" ON banks;

    -- Expense categories policies
    DROP POLICY IF EXISTS "Users can view expense categories" ON expense_categories;
    DROP POLICY IF EXISTS "Users can insert own expense categories" ON expense_categories;
    DROP POLICY IF EXISTS "Users can update own expense categories" ON expense_categories;
    DROP POLICY IF EXISTS "Users can delete own expense categories" ON expense_categories;

    -- Income categories policies
    DROP POLICY IF EXISTS "Users can view income categories" ON income_categories;
    DROP POLICY IF EXISTS "Users can insert own income categories" ON income_categories;
    DROP POLICY IF EXISTS "Users can update own income categories" ON income_categories;
    DROP POLICY IF EXISTS "Users can delete own income categories" ON income_categories;

    -- Expenses policies
    DROP POLICY IF EXISTS "Users can view own expenses" ON expenses;
    DROP POLICY IF EXISTS "Users can insert own expenses" ON expenses;
    DROP POLICY IF EXISTS "Users can update own expenses" ON expenses;
    DROP POLICY IF EXISTS "Users can delete own expenses" ON expenses;

    -- Incomes policies
    DROP POLICY IF EXISTS "Users can view own incomes" ON incomes;
    DROP POLICY IF EXISTS "Users can insert own incomes" ON incomes;
    DROP POLICY IF EXISTS "Users can update own incomes" ON incomes;
    DROP POLICY IF EXISTS "Users can delete own incomes" ON incomes;

    -- Bank transfers policies
    DROP POLICY IF EXISTS "Users can view own transfers" ON bank_transfers;
    DROP POLICY IF EXISTS "Users can insert own transfers" ON bank_transfers;
    DROP POLICY IF EXISTS "Users can delete own transfers" ON bank_transfers;

    -- Loans policies
    DROP POLICY IF EXISTS "Users can view own loans" ON loans;
    DROP POLICY IF EXISTS "Users can insert own loans" ON loans;
    DROP POLICY IF EXISTS "Users can update own loans" ON loans;
    DROP POLICY IF EXISTS "Users can delete own loans" ON loans;

    -- Loan payments policies
    DROP POLICY IF EXISTS "Users can view own loan payments" ON loan_payments;
    DROP POLICY IF EXISTS "Users can insert own loan payments" ON loan_payments;
    DROP POLICY IF EXISTS "Users can update own loan payments" ON loan_payments;
    DROP POLICY IF EXISTS "Users can delete own loan payments" ON loan_payments;

    -- Other assets policies
    DROP POLICY IF EXISTS "Users can view own other assets" ON other_assets;
    DROP POLICY IF EXISTS "Users can insert own other assets" ON other_assets;
    DROP POLICY IF EXISTS "Users can update own other assets" ON other_assets;
    DROP POLICY IF EXISTS "Users can delete own other assets" ON other_assets;

    -- Net worth history policies
    DROP POLICY IF EXISTS "Users can view own net worth history" ON net_worth_history;
    DROP POLICY IF EXISTS "Users can insert own net worth history" ON net_worth_history;
    DROP POLICY IF EXISTS "Users can update own net worth history" ON net_worth_history;

    -- User actions policies
    DROP POLICY IF EXISTS "Users can view own actions" ON user_actions;
    DROP POLICY IF EXISTS "Users can insert own actions" ON user_actions;
END $$;

-- Create all policies
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can view own banks" ON banks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own banks" ON banks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own banks" ON banks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own banks" ON banks FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view expense categories" ON expense_categories
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can insert own expense categories" ON expense_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own expense categories" ON expense_categories
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own expense categories" ON expense_categories
    FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view income categories" ON income_categories
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can insert own income categories" ON income_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own income categories" ON income_categories
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own income categories" ON income_categories
    FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own expenses" ON expenses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own expenses" ON expenses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own expenses" ON expenses FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own expenses" ON expenses FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own incomes" ON incomes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own incomes" ON incomes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own incomes" ON incomes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own incomes" ON incomes FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own transfers" ON bank_transfers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transfers" ON bank_transfers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own transfers" ON bank_transfers FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own loans" ON loans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own loans" ON loans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own loans" ON loans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own loans" ON loans FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own loan payments" ON loan_payments
    FOR SELECT USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can insert own loan payments" ON loan_payments
    FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can update own loan payments" ON loan_payments
    FOR UPDATE USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can delete own loan payments" ON loan_payments
    FOR DELETE USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));

CREATE POLICY "Users can view own other assets" ON other_assets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own other assets" ON other_assets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own other assets" ON other_assets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own other assets" ON other_assets FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own net worth history" ON net_worth_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own net worth history" ON net_worth_history FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own net worth history" ON net_worth_history FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own actions" ON user_actions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own actions" ON user_actions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_banks_updated_at ON banks;
DROP TRIGGER IF EXISTS update_expenses_updated_at ON expenses;
DROP TRIGGER IF EXISTS update_incomes_updated_at ON incomes;
DROP TRIGGER IF EXISTS update_loans_updated_at ON loans;
DROP TRIGGER IF EXISTS update_loan_payments_updated_at ON loan_payments;
DROP TRIGGER IF EXISTS update_other_assets_updated_at ON other_assets;

-- Create triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_banks_updated_at BEFORE UPDATE ON banks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_incomes_updated_at BEFORE UPDATE ON incomes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_loans_updated_at BEFORE UPDATE ON loans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_loan_payments_updated_at BEFORE UPDATE ON loan_payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_other_assets_updated_at BEFORE UPDATE ON other_assets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO profiles (id, email, full_name)
    VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name')
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop and recreate trigger for new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

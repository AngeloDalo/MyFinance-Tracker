-- ============================================
-- MyFinance Tracker - Database Schema
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. USER PROFILES
-- ============================================
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    full_name TEXT,
    avatar_url TEXT,
    theme TEXT DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
    inactivity_timeout INTEGER DEFAULT 20, -- minutes
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. BANKS (Banche)
-- ============================================
CREATE TABLE banks (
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

CREATE INDEX idx_banks_user_id ON banks(user_id);

-- ============================================
-- 3. EXPENSE CATEGORIES (Categorie Uscite)
-- ============================================
CREATE TABLE expense_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = predefinita
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_expense_categories_user_id ON expense_categories(user_id);

-- ============================================
-- 4. INCOME CATEGORIES (Categorie Entrate)
-- ============================================
CREATE TABLE income_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = predefinita
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_income_categories_user_id ON income_categories(user_id);

-- ============================================
-- 5. EXPENSES (Uscite)
-- ============================================
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    category_id UUID NOT NULL REFERENCES expense_categories(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    bank_id UUID REFERENCES banks(id), -- Nullable for CSV imports
    note TEXT,
    is_recurring BOOLEAN DEFAULT FALSE,
    is_imported BOOLEAN DEFAULT FALSE, -- TRUE if imported from CSV
    attachment_url TEXT,
    loan_payment_id UUID, -- Reference to loan payment if this expense is a loan payment
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_expenses_user_id ON expenses(user_id);
CREATE INDEX idx_expenses_date ON expenses(date);
CREATE INDEX idx_expenses_category_id ON expenses(category_id);
CREATE INDEX idx_expenses_bank_id ON expenses(bank_id);

-- ============================================
-- 6. INCOMES (Entrate)
-- ============================================
CREATE TABLE incomes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    category_id UUID NOT NULL REFERENCES income_categories(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    bank_id UUID REFERENCES banks(id), -- Nullable for CSV imports
    note TEXT,
    is_imported BOOLEAN DEFAULT FALSE, -- TRUE if imported from CSV
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_incomes_user_id ON incomes(user_id);
CREATE INDEX idx_incomes_date ON incomes(date);
CREATE INDEX idx_incomes_category_id ON incomes(category_id);
CREATE INDEX idx_incomes_bank_id ON incomes(bank_id);

-- ============================================
-- 7. BANK TRANSFERS (Trasferimenti tra Banche)
-- ============================================
CREATE TABLE bank_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    from_bank_id UUID NOT NULL REFERENCES banks(id),
    to_bank_id UUID NOT NULL REFERENCES banks(id),
    amount DECIMAL(15,2) NOT NULL CHECK (amount > 0),
    date DATE NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_bank_transfers_user_id ON bank_transfers(user_id);

-- ============================================
-- 8. LOANS (Prestiti)
-- ============================================
CREATE TABLE loans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    institution TEXT NOT NULL, -- Istituto erogante
    purpose TEXT NOT NULL, -- Motivazione (Auto, Casa, Studi, ecc.)
    amount_requested DECIMAL(15,2) NOT NULL, -- Importo richiesto
    total_installments INTEGER NOT NULL, -- Rate totali
    tan DECIMAL(5,3) NOT NULL, -- TAN %
    taeg DECIMAL(5,3) NOT NULL, -- TAEG %
    first_installment_date DATE NOT NULL, -- Prima rata
    last_installment_date DATE NOT NULL, -- Ultima rata
    first_installment_amount DECIMAL(15,2) NOT NULL, -- Importo prima rata
    last_installment_amount DECIMAL(15,2) NOT NULL, -- Importo ultima rata
    recurring_installment_amount DECIMAL(15,2) NOT NULL, -- Rata ricorrente
    first_interest_amount DECIMAL(15,2) NOT NULL, -- Quota interessi prima rata
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loans_user_id ON loans(user_id);

-- ============================================
-- 9. LOAN PAYMENTS (Pagamenti Rate Prestito)
-- ============================================
CREATE TABLE loan_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    installment_number INTEGER NOT NULL,
    due_date DATE NOT NULL, -- Data scadenza rata
    amount DECIMAL(15,2) NOT NULL, -- Importo rata
    interest_amount DECIMAL(15,2) NOT NULL, -- Quota interessi
    capital_amount DECIMAL(15,2) NOT NULL, -- Quota capitale
    is_paid BOOLEAN DEFAULT FALSE,
    paid_date DATE, -- Data effettivo pagamento
    bank_id UUID REFERENCES banks(id), -- Banca usata per pagamento
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loan_payments_loan_id ON loan_payments(loan_id);

-- ============================================
-- 10. OTHER ASSETS (Altre Attività)
-- ============================================
CREATE TABLE other_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL, -- Oro, Orologio, Immobile, Cripto, NFT, ecc.
    purchase_date DATE NOT NULL,
    purchase_price DECIMAL(15,2) NOT NULL,
    current_value DECIMAL(15,2) NOT NULL,
    note TEXT,
    photo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_other_assets_user_id ON other_assets(user_id);

-- ============================================
-- 11. NET WORTH HISTORY (Storico Patrimonio)
-- ============================================
CREATE TABLE net_worth_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_banks DECIMAL(15,2) DEFAULT 0, -- Totale liquidità banche
    total_other_assets DECIMAL(15,2) DEFAULT 0, -- Totale altre attività
    total_loans_remaining DECIMAL(15,2) DEFAULT 0, -- Totale debiti residui (negativo)
    total_value DECIMAL(15,2) NOT NULL, -- Patrimonio netto totale
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, date)
);

CREATE INDEX idx_net_worth_history_user_id ON net_worth_history(user_id);
CREATE INDEX idx_net_worth_history_date ON net_worth_history(date);

-- ============================================
-- 12. USER ACTIONS LOG (Per funzionalità Undo)
-- ============================================
CREATE TABLE user_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL, -- 'CREATE', 'UPDATE', 'DELETE'
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    old_data JSONB, -- Dati prima della modifica
    new_data JSONB, -- Dati dopo la modifica
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_user_actions_user_id ON user_actions(user_id);
CREATE INDEX idx_user_actions_created_at ON user_actions(created_at);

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

-- Profiles policies
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Banks policies
CREATE POLICY "Users can view own banks" ON banks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own banks" ON banks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own banks" ON banks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own banks" ON banks FOR DELETE USING (auth.uid() = user_id);

-- Expense categories policies (include default categories)
CREATE POLICY "Users can view expense categories" ON expense_categories
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can insert own expense categories" ON expense_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own expense categories" ON expense_categories
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own expense categories" ON expense_categories
    FOR DELETE USING (auth.uid() = user_id);

-- Income categories policies (include default categories)
CREATE POLICY "Users can view income categories" ON income_categories
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can insert own income categories" ON income_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own income categories" ON income_categories
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own income categories" ON income_categories
    FOR DELETE USING (auth.uid() = user_id);

-- Expenses policies
CREATE POLICY "Users can view own expenses" ON expenses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own expenses" ON expenses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own expenses" ON expenses FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own expenses" ON expenses FOR DELETE USING (auth.uid() = user_id);

-- Incomes policies
CREATE POLICY "Users can view own incomes" ON incomes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own incomes" ON incomes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own incomes" ON incomes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own incomes" ON incomes FOR DELETE USING (auth.uid() = user_id);

-- Bank transfers policies
CREATE POLICY "Users can view own transfers" ON bank_transfers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transfers" ON bank_transfers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own transfers" ON bank_transfers FOR DELETE USING (auth.uid() = user_id);

-- Loans policies
CREATE POLICY "Users can view own loans" ON loans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own loans" ON loans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own loans" ON loans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own loans" ON loans FOR DELETE USING (auth.uid() = user_id);

-- Loan payments policies (through loan ownership)
CREATE POLICY "Users can view own loan payments" ON loan_payments
    FOR SELECT USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can insert own loan payments" ON loan_payments
    FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can update own loan payments" ON loan_payments
    FOR UPDATE USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));
CREATE POLICY "Users can delete own loan payments" ON loan_payments
    FOR DELETE USING (EXISTS (SELECT 1 FROM loans WHERE loans.id = loan_payments.loan_id AND loans.user_id = auth.uid()));

-- Other assets policies
CREATE POLICY "Users can view own other assets" ON other_assets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own other assets" ON other_assets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own other assets" ON other_assets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own other assets" ON other_assets FOR DELETE USING (auth.uid() = user_id);

-- Net worth history policies
CREATE POLICY "Users can view own net worth history" ON net_worth_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own net worth history" ON net_worth_history FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own net worth history" ON net_worth_history FOR UPDATE USING (auth.uid() = user_id);

-- User actions policies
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

-- Apply updated_at trigger to relevant tables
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
    VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

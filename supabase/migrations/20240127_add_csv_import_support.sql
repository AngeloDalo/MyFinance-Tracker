-- ============================================
-- Migration: Add CSV Import Support for Incomes
-- Date: 2024-01-27
-- Description:
--   - Add is_imported column to distinguish CSV imports from manual entries
--   - Make bank_id nullable for imported transactions
-- ============================================

-- 1. Add is_imported column (default FALSE for existing records)
ALTER TABLE incomes
ADD COLUMN IF NOT EXISTS is_imported BOOLEAN DEFAULT FALSE;

-- 2. Make bank_id nullable to allow imports without bank reference
-- First drop the NOT NULL constraint
ALTER TABLE incomes
ALTER COLUMN bank_id DROP NOT NULL;

-- 3. Update any existing records to explicitly set is_imported = FALSE
UPDATE incomes
SET is_imported = FALSE
WHERE is_imported IS NULL;

-- Add a comment for documentation
COMMENT ON COLUMN incomes.is_imported IS 'TRUE if the income was imported from CSV, FALSE if manually entered. Imported incomes do not update bank balances.';
COMMENT ON COLUMN incomes.bank_id IS 'Reference to the bank account. NULL for imported transactions without bank info.';

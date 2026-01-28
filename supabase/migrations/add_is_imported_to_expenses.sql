-- Migration: Add is_imported column and make bank_id nullable in expenses table
-- This is needed to support CSV import functionality for expenses
-- Imported transactions don't update bank balances

-- Add is_imported column
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS is_imported BOOLEAN DEFAULT FALSE;

-- Update existing records to be marked as not imported
UPDATE expenses SET is_imported = FALSE WHERE is_imported IS NULL;

-- Make bank_id nullable (for CSV imports without bank association)
ALTER TABLE expenses ALTER COLUMN bank_id DROP NOT NULL;

-- Add comments to document the columns
COMMENT ON COLUMN expenses.is_imported IS 'TRUE if imported from CSV - these transactions do not update bank balances';
COMMENT ON COLUMN expenses.bank_id IS 'Bank associated with this expense - nullable for CSV imports';

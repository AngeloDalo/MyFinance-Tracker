-- Migration: Rename "Prestito" category to "Prestito/Mutuo" in expense_categories
-- This category is protected and cannot be deleted or renamed by users

UPDATE expense_categories
SET name = 'Prestito/Mutuo'
WHERE name = 'Prestito' AND is_default = true;

-- If the category doesn't exist, create it as a default category
INSERT INTO expense_categories (name, icon, is_default, user_id)
SELECT 'Prestito/Mutuo', '🏦', true, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM expense_categories WHERE name = 'Prestito/Mutuo' AND is_default = true
);

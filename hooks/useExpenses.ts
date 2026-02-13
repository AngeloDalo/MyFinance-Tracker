import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Expense, ExpenseCategory, CreateExpenseData, UpdateExpenseData, CreateExpenseCategoryData, CsvExpenseImportRow, ExpenseImportResult } from '../types/expense';

// Protected category name that cannot be deleted or renamed
export const PROTECTED_CATEGORY_NAME = 'Prestito/Mutuo';

export const useExpenses = () => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh expenses without showing loading spinner
  const refreshExpenses = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('expenses')
        .select(`
          *,
          category:expense_categories(*),
          bank:banks(*)
        `)
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (fetchError) throw fetchError;
      setExpenses(data || []);
    } catch (err) {
      console.error('Error refreshing expenses:', err);
    }
  }, [user]);

  // Refresh categories
  const refreshCategories = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch default categories (user_id is null) and user's custom categories
      const { data, error: fetchError } = await supabase
        .from('expense_categories')
        .select('*')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .order('is_default', { ascending: false })
        .order('name', { ascending: true });

      if (fetchError) throw fetchError;
      setCategories(data || []);
    } catch (err) {
      console.error('Error refreshing categories:', err);
    }
  }, [user]);

  // Load all data (categories + expenses)
  const loadData = useCallback(async (showLoader = true) => {
    if (!user) {
      setLoading(false);
      setExpenses([]);
      setCategories([]);
      return;
    }

    try {
      if (showLoader) {
        setLoading(true);
        setError(null);
      }

      const [categoriesResult, expensesResult] = await Promise.all([
        supabase
          .from('expense_categories')
          .select('*')
          .or(`user_id.is.null,user_id.eq.${user.id}`)
          .order('is_default', { ascending: false })
          .order('name', { ascending: true }),
        supabase
          .from('expenses')
          .select(`
            *,
            category:expense_categories(*),
            bank:banks(*)
          `)
          .eq('user_id', user.id)
          .order('date', { ascending: false }),
      ]);

      if (categoriesResult.error) {
        console.error('Error fetching categories:', categoriesResult.error);
        setCategories([]);
      } else {
        setCategories(categoriesResult.data || []);
      }

      if (expensesResult.error) {
        console.error('Error fetching expenses:', expensesResult.error);
        if (showLoader) setError(expensesResult.error.message);
        setExpenses([]);
      } else {
        setExpenses(expensesResult.data || []);
      }
    } catch (err) {
      console.error('Error loading expenses data:', err);
      if (showLoader) setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Initial fetch
  useEffect(() => {
    let isMounted = true;
    let timeoutId: NodeJS.Timeout;

    if (!user) {
      setLoading(false);
      setExpenses([]);
      setCategories([]);
      return;
    }

    timeoutId = setTimeout(() => {
      if (isMounted) {
        console.warn('Expenses loading timeout - stopping loader');
        setLoading(false);
        setError('Timeout nel caricamento. Verifica la connessione.');
      }
    }, 15000);

    loadData(true).finally(() => clearTimeout(timeoutId));

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Reload data silently when app returns from background
  useEffect(() => {
    if (!user) return;

    let hiddenAt = 0;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt > 0 && Date.now() - hiddenAt > 30_000) {
        // Away for more than 30s, silently refresh data
        loadData(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [user, loadData]);

  // Create a new expense
  const createExpense = async (data: CreateExpenseData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Insert expense record
      const { error: insertError } = await supabase
        .from('expenses')
        .insert({
          user_id: user.id,
          date: data.date,
          category_id: data.category_id,
          amount: data.amount,
          bank_id: data.bank_id,
          note: data.note || null,
        });

      if (insertError) throw insertError;

      // Update bank balance (subtract for expenses)
      const { data: bankData, error: bankFetchError } = await supabase
        .from('banks')
        .select('balance')
        .eq('id', data.bank_id)
        .single();

      if (bankFetchError) throw bankFetchError;

      const { error: bankUpdateError } = await supabase
        .from('banks')
        .update({ balance: bankData.balance - data.amount })
        .eq('id', data.bank_id);

      if (bankUpdateError) throw bankUpdateError;

      await refreshExpenses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update an expense
  const updateExpense = async (id: string, data: UpdateExpenseData, oldExpense: Expense): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Calculate balance adjustments if amount or bank changed
      const amountChanged = data.amount !== undefined && data.amount !== oldExpense.amount;
      const bankChanged = data.bank_id !== undefined && data.bank_id !== oldExpense.bank_id;

      // Update expense record
      const { error: updateError } = await supabase
        .from('expenses')
        .update(data)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Only adjust bank balances if this is NOT an imported transaction
      // and either the amount or bank changed
      if (!oldExpense.is_imported && (amountChanged || bankChanged)) {
        // Add old amount back to old bank (revert the expense)
        if (oldExpense.bank_id) {
          const { data: oldBankData, error: oldBankFetchError } = await supabase
            .from('banks')
            .select('balance')
            .eq('id', oldExpense.bank_id)
            .single();

          if (oldBankFetchError) throw oldBankFetchError;

          const { error: oldBankUpdateError } = await supabase
            .from('banks')
            .update({ balance: oldBankData.balance + oldExpense.amount })
            .eq('id', oldExpense.bank_id);

          if (oldBankUpdateError) throw oldBankUpdateError;
        }

        // Subtract new amount from new bank
        const newBankId = data.bank_id || oldExpense.bank_id;
        const newAmount = data.amount !== undefined ? data.amount : oldExpense.amount;

        if (newBankId) {
          const { data: newBankData, error: newBankFetchError } = await supabase
            .from('banks')
            .select('balance')
            .eq('id', newBankId)
            .single();

          if (newBankFetchError) throw newBankFetchError;

          const { error: newBankUpdateError } = await supabase
            .from('banks')
            .update({ balance: newBankData.balance - newAmount })
            .eq('id', newBankId);

          if (newBankUpdateError) throw newBankUpdateError;
        }
      }

      await refreshExpenses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete an expense
  const deleteExpense = async (expense: Expense): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Delete expense record
      const { error: deleteError } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expense.id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      // Only update bank balance if this is NOT an imported transaction and has a bank_id
      if (!expense.is_imported && expense.bank_id) {
        const { data: bankData, error: bankFetchError } = await supabase
          .from('banks')
          .select('balance')
          .eq('id', expense.bank_id)
          .single();

        if (bankFetchError) throw bankFetchError;

        // Add amount back to bank (revert the expense)
        const { error: bankUpdateError } = await supabase
          .from('banks')
          .update({ balance: bankData.balance + expense.amount })
          .eq('id', expense.bank_id);

        if (bankUpdateError) throw bankUpdateError;
      }

      await refreshExpenses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Check if a category with the given name already exists
  const checkCategoryExists = (name: string, excludeId?: string): ExpenseCategory | undefined => {
    const normalizedName = name.trim().toLowerCase();
    return categories.find(
      (c) => c.name.toLowerCase() === normalizedName && c.id !== excludeId
    );
  };

  // Create a custom category
  const createCategory = async (data: CreateExpenseCategoryData): Promise<{ success: boolean; error?: string; category?: ExpenseCategory; existingCategory?: ExpenseCategory }> => {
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
        .from('expense_categories')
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

  // Update a category (icon and/or name)
  const updateCategory = async (
    categoryId: string,
    updates: { icon?: string; name?: string }
  ): Promise<{ success: boolean; error?: string; mergeRequired?: boolean; targetCategory?: ExpenseCategory }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    // Check if category exists
    const category = categories.find(c => c.id === categoryId);
    if (!category) {
      return { success: false, error: 'Categoria non trovata' };
    }

    // Prevent renaming the protected category
    if (category.name === PROTECTED_CATEGORY_NAME && updates.name && updates.name.trim() !== PROTECTED_CATEGORY_NAME) {
      return { success: false, error: `La categoria "${PROTECTED_CATEGORY_NAME}" non può essere rinominata` };
    }

    // If renaming, check if the new name already exists
    if (updates.name && updates.name.trim().toLowerCase() !== category.name.toLowerCase()) {
      const existingCategory = checkCategoryExists(updates.name, categoryId);
      if (existingCategory) {
        // Return that merge is required
        return {
          success: false,
          error: `Esiste già una categoria "${existingCategory.name}". Vuoi unire le due categorie?`,
          mergeRequired: true,
          targetCategory: existingCategory,
        };
      }
    }

    try {
      const updateData: { icon?: string; name?: string } = {};
      if (updates.icon) updateData.icon = updates.icon;
      if (updates.name) updateData.name = updates.name.trim();

      // For default categories (user_id is null), update without user_id filter
      let query = supabase
        .from('expense_categories')
        .update(updateData)
        .eq('id', categoryId);

      if (!category.is_default) {
        query = query.eq('user_id', user.id);
      }

      const { error: updateError } = await query;

      if (updateError) throw updateError;

      await refreshCategories();
      await refreshExpenses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella modifica della categoria' };
    }
  };

  // Merge two categories: move all expenses from sourceId to targetId, then delete source
  const mergeCategories = async (
    sourceCategoryId: string,
    targetCategoryId: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    const sourceCategory = categories.find(c => c.id === sourceCategoryId);
    const targetCategory = categories.find(c => c.id === targetCategoryId);

    if (!sourceCategory || !targetCategory) {
      return { success: false, error: 'Categoria non trovata' };
    }

    // Cannot delete the protected category
    if (sourceCategory.name === PROTECTED_CATEGORY_NAME) {
      return { success: false, error: `La categoria "${PROTECTED_CATEGORY_NAME}" non può essere eliminata` };
    }

    try {
      // 1. Update all expenses from source category to target category
      const { error: updateExpensesError } = await supabase
        .from('expenses')
        .update({ category_id: targetCategoryId })
        .eq('category_id', sourceCategoryId)
        .eq('user_id', user.id);

      if (updateExpensesError) throw updateExpensesError;

      // 2. Delete the source category
      let deleteQuery = supabase
        .from('expense_categories')
        .delete()
        .eq('id', sourceCategoryId);

      if (!sourceCategory.is_default) {
        deleteQuery = deleteQuery.eq('user_id', user.id);
      }

      const { error: deleteError } = await deleteQuery;

      if (deleteError) throw deleteError;

      await refreshCategories();
      await refreshExpenses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella fusione delle categorie' };
    }
  };

  // Helper to parse date in multiple formats
  const parseDate = (dateStr: string): string | null => {
    if (!dateStr) return null;

    const cleaned = dateStr.trim().replace(/"/g, '');

    // Try ISO format first: YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
      const d = new Date(cleaned);
      if (!isNaN(d.getTime())) return cleaned;
    }

    // Try DD/MM/YYYY or DD-MM-YYYY
    const match = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (match) {
      const [, day, month, year] = match;
      const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      const d = new Date(isoDate);
      if (!isNaN(d.getTime())) return isoDate;
    }

    // Try other common formats
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }

    return null;
  };

  // Import expenses from CSV data
  const importFromCsv = async (rows: CsvExpenseImportRow[], bankId?: string): Promise<ExpenseImportResult> => {
    if (!user) {
      return { success: false, imported: 0, errors: ['Utente non autenticato'], categoriesCreated: [] };
    }

    const errors: string[] = [];
    const categoriesCreated: string[] = [];
    let imported = 0;

    // Default icon for auto-created categories
    const defaultIcon = '📁';

    try {
      // Get current categories (fresh fetch to avoid stale data)
      const { data: currentCategories, error: catFetchError } = await supabase
        .from('expense_categories')
        .select('*')
        .or(`user_id.is.null,user_id.eq.${user.id}`);

      if (catFetchError) {
        return { success: false, imported: 0, errors: ['Errore nel caricamento delle categorie'], categoriesCreated: [] };
      }

      // Map of category names (lowercase) to IDs
      const categoryMap = new Map<string, string>();
      (currentCategories || []).forEach((cat) => {
        categoryMap.set(cat.name.toLowerCase(), cat.id);
      });

      // Prepare data for batch insert
      const expensesToInsert: Array<{
        user_id: string;
        date: string;
        category_id: string;
        amount: number;
        bank_id: string | null;
        note: string;
        is_imported: boolean;
      }> = [];

      // Process each row
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 1;

        try {
          // Validate and parse date
          const formattedDate = parseDate(row.date);
          if (!formattedDate) {
            errors.push(`Riga ${rowNum}: Data non valida "${row.date}"`);
            continue;
          }

          // Validate amount
          if (isNaN(row.amount) || row.amount <= 0) {
            errors.push(`Riga ${rowNum}: Importo non valido "${row.amount}"`);
            continue;
          }

          // Find or create category
          const categoryNameLower = row.categoryName.trim().toLowerCase();
          let categoryId = categoryMap.get(categoryNameLower);

          if (!categoryId) {
            // Create new category
            const { data: newCat, error: newCatError } = await supabase
              .from('expense_categories')
              .insert({
                user_id: user.id,
                name: row.categoryName.trim(),
                icon: defaultIcon,
                is_default: false,
              })
              .select()
              .single();

            if (newCatError) {
              errors.push(`Riga ${rowNum}: Errore creazione categoria "${row.categoryName}"`);
              continue;
            }

            categoryId = newCat.id;
            categoryMap.set(categoryNameLower, categoryId);
            categoriesCreated.push(row.categoryName.trim());
          }

          // Add to batch
          expensesToInsert.push({
            user_id: user.id,
            date: formattedDate,
            category_id: categoryId,
            amount: row.amount,
            bank_id: bankId,
            note: 'Importato da CSV',
            is_imported: true,
          });

        } catch (err) {
          errors.push(`Riga ${rowNum}: Errore imprevisto`);
        }
      }

      // Batch insert all expenses at once
      if (expensesToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('expenses')
          .insert(expensesToInsert);

        if (insertError) {
          errors.push(`Errore inserimento batch: ${insertError.message}`);
        } else {
          imported = expensesToInsert.length;
        }
      }

      // Refresh data - with error handling to prevent hanging
      try {
        await Promise.all([refreshCategories(), refreshExpenses()]);
      } catch (refreshError) {
        console.error('Error refreshing data after import:', refreshError);
        // Don't fail the whole import if refresh fails
      }

    } catch (err) {
      console.error('Import error:', err);
      errors.push(`Errore generale: ${err instanceof Error ? err.message : 'Errore sconosciuto'}`);
    }

    return {
      success: imported > 0 && errors.length === 0,
      imported,
      errors,
      categoriesCreated,
    };
  };

  // Helper function to parse a CSV line respecting quoted values
  const parseCsvLine = (line: string, separator: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Escaped quote
          current += '"';
          i++;
        } else {
          // Toggle quote mode
          inQuotes = !inQuotes;
        }
      } else if (char === separator && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim());

    return cells;
  };

  // Helper to parse amount with European or US format
  const parseAmount = (amountStr: string): number | null => {
    if (!amountStr) return null;

    // Remove quotes and spaces
    let cleaned = amountStr.replace(/"/g, '').trim();

    // Handle European format: 1.234,56 or 1234,56
    // Handle US format: 1,234.56 or 1234.56

    // Check if it's European format (comma as decimal separator)
    // Pattern: digits, optional dots as thousand separators, comma, digits
    const europeanPattern = /^-?\d{1,3}(\.\d{3})*,\d{1,2}$/;
    // Also match simple European: 1234,56
    const simpleEuropeanPattern = /^-?\d+,\d{1,2}$/;

    if (europeanPattern.test(cleaned) || simpleEuropeanPattern.test(cleaned)) {
      // European format: remove dots (thousand sep), replace comma with dot
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // Assume US/standard format or just comma as thousand separator
      // Remove commas if they're thousand separators (1,234.56 -> 1234.56)
      // If there's no dot, comma might be decimal separator
      if (cleaned.includes('.')) {
        // Has dot, so commas are thousand separators
        cleaned = cleaned.replace(/,/g, '');
      } else if (cleaned.includes(',')) {
        // No dot, comma might be decimal separator
        const parts = cleaned.split(',');
        if (parts.length === 2 && parts[1].length <= 2) {
          // Likely decimal separator
          cleaned = cleaned.replace(',', '.');
        } else {
          // Likely thousand separator
          cleaned = cleaned.replace(/,/g, '');
        }
      }
    }

    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  };

  // Parse CSV content
  const parseCsv = (content: string): { rows: CsvExpenseImportRow[]; errors: string[] } => {
    const lines = content.trim().split(/\r?\n/);
    const rows: CsvExpenseImportRow[] = [];
    const errors: string[] = [];

    if (lines.length < 2) {
      return { rows: [], errors: ['Il file deve contenere almeno una riga di intestazione e una di dati'] };
    }

    // Detect separator: count semicolons vs commas in header
    const headerLine = lines[0];
    const semicolonCount = (headerLine.match(/;/g) || []).length;
    const commaCount = (headerLine.match(/,/g) || []).length;
    const separator = semicolonCount >= commaCount ? ';' : ',';

    // Check header
    const header = parseCsvLine(headerLine.toLowerCase(), separator);
    const hasValidHeader = header.some(h => h.includes('data')) &&
                          header.some(h => h.includes('totale') || h.includes('importo') || h.includes('amount')) &&
                          header.some(h => h.includes('uscita') || h.includes('categoria') || h.includes('category'));

    const startIndex = hasValidHeader ? 1 : 0;

    if (!hasValidHeader) {
      errors.push('Intestazione non riconosciuta. Assumendo ordine: DATA, TOTALE, USCITA');
    }

    // Find column indices
    let dateIdx = 0, amountIdx = 1, categoryIdx = 2;
    if (hasValidHeader) {
      dateIdx = header.findIndex(h => h.includes('data'));
      amountIdx = header.findIndex(h => h.includes('totale') || h.includes('importo') || h.includes('amount'));
      categoryIdx = header.findIndex(h => h.includes('uscita') || h.includes('categoria') || h.includes('category'));
    }

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Parse line respecting quotes
      const cells = parseCsvLine(line, separator);

      if (cells.length < 3) {
        errors.push(`Riga ${i + 1}: formato non valido (${cells.length} colonne, richieste 3)`);
        continue;
      }

      const dateStr = cells[dateIdx]?.replace(/"/g, '').trim();
      const amountStr = cells[amountIdx];
      const categoryName = cells[categoryIdx]?.replace(/"/g, '').trim();

      if (!dateStr || !amountStr || !categoryName) {
        errors.push(`Riga ${i + 1}: valori mancanti`);
        continue;
      }

      const amount = parseAmount(amountStr);
      if (amount === null || amount <= 0) {
        errors.push(`Riga ${i + 1}: importo non valido "${amountStr}"`);
        continue;
      }

      rows.push({
        date: dateStr,
        amount: Math.abs(amount),
        categoryName,
      });
    }

    return { rows, errors };
  };

  // Calculate total for current month
  const currentMonthTotal = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return expenses
      .filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === currentMonth && expenseDate.getFullYear() === currentYear;
      })
      .reduce((sum, expense) => sum + expense.amount, 0);
  }, [expenses]);

  // Calculate total for previous month
  const previousMonthTotal = useMemo(() => {
    const now = new Date();
    const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

    return expenses
      .filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === prevMonth && expenseDate.getFullYear() === prevYear;
      })
      .reduce((sum, expense) => sum + expense.amount, 0);
  }, [expenses]);

  // Group expenses by category for current month
  const expensesByCategory = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const grouped: Record<string, { category: ExpenseCategory; total: number; count: number }> = {};

    expenses
      .filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate.getMonth() === currentMonth && expenseDate.getFullYear() === currentYear;
      })
      .forEach((expense) => {
        if (expense.category) {
          if (!grouped[expense.category.id]) {
            grouped[expense.category.id] = {
              category: expense.category,
              total: 0,
              count: 0,
            };
          }
          grouped[expense.category.id].total += expense.amount;
          grouped[expense.category.id].count += 1;
        }
      });

    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [expenses]);

  // Calculate month-over-month change percentage
  const monthlyChange = useMemo(() => {
    if (previousMonthTotal === 0) return currentMonthTotal > 0 ? 100 : 0;
    return ((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 100;
  }, [currentMonthTotal, previousMonthTotal]);

  // Delete a category (only if no transactions use it)
  const deleteCategory = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    const category = categories.find(c => c.id === categoryId);
    if (!category) {
      return { success: false, error: 'Categoria non trovata' };
    }

    // Cannot delete the protected category
    if (category.name === PROTECTED_CATEGORY_NAME) {
      return { success: false, error: `La categoria "${PROTECTED_CATEGORY_NAME}" non può essere eliminata` };
    }

    // Check if there are any expenses using this category
    const { count, error: countError } = await supabase
      .from('expenses')
      .select('*', { count: 'exact', head: true })
      .eq('category_id', categoryId);

    if (countError) {
      return { success: false, error: 'Errore nel controllo delle transazioni' };
    }

    if (count && count > 0) {
      return { success: false, error: `Impossibile eliminare: ${count} ${count === 1 ? 'transazione usa' : 'transazioni usano'} questa categoria` };
    }

    // Delete the category
    try {
      let deleteQuery = supabase
        .from('expense_categories')
        .delete()
        .eq('id', categoryId);

      if (!category.is_default) {
        deleteQuery = deleteQuery.eq('user_id', user.id);
      }

      const { error: deleteError } = await deleteQuery;

      if (deleteError) throw deleteError;

      await refreshCategories();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione della categoria' };
    }
  };

  // Get expenses grouped by month for chart (last 6 months)
  const expensesByMonth = useMemo(() => {
    const months: { month: string; total: number; date: Date }[] = [];
    const now = new Date();

    // Generate last 6 months
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
      months.push({ month: monthKey, total: 0, date });
    }

    // Sum expenses for each month
    expenses.forEach((expense) => {
      const expenseDate = new Date(expense.date);
      const monthEntry = months.find(
        (m) => m.date.getMonth() === expenseDate.getMonth() && m.date.getFullYear() === expenseDate.getFullYear()
      );
      if (monthEntry) {
        monthEntry.total += expense.amount;
      }
    });

    return months.map(({ month, total }) => ({ month, total }));
  }, [expenses]);

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      await Promise.all([refreshExpenses(), refreshCategories()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user, refreshExpenses, refreshCategories]);

  return {
    expenses,
    categories,
    loading,
    error,
    currentMonthTotal,
    previousMonthTotal,
    monthlyChange,
    expensesByCategory,
    createExpense,
    updateExpense,
    deleteExpense,
    createCategory,
    updateCategory,
    deleteCategory,
    mergeCategories,
    checkCategoryExists,
    importFromCsv,
    parseCsv,
    expensesByMonth,
    refreshExpenses,
    refreshCategories,
    reload,
  };
};

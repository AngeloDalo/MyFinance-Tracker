import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Income, IncomeCategory, CreateIncomeData, UpdateIncomeData, CreateCategoryData, CsvImportRow, ImportResult } from '../types/income';

export const useIncomes = () => {
  const { user } = useAuth();
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [categories, setCategories] = useState<IncomeCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh incomes without showing loading spinner
  const refreshIncomes = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('incomes')
        .select(`
          *,
          category:income_categories(*),
          bank:banks(*)
        `)
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (fetchError) throw fetchError;
      setIncomes(data || []);
    } catch (err) {
      console.error('Error refreshing incomes:', err);
    }
  }, [user]);

  // Refresh categories
  const refreshCategories = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch default categories (user_id is null) and user's custom categories
      const { data, error: fetchError } = await supabase
        .from('income_categories')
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

  // Load all data (categories + incomes)
  const loadData = useCallback(async (showLoader = true) => {
    if (!user) {
      setLoading(false);
      setIncomes([]);
      setCategories([]);
      return;
    }

    try {
      if (showLoader) {
        setLoading(true);
        setError(null);
      }

      const [categoriesResult, incomesResult] = await Promise.all([
        supabase
          .from('income_categories')
          .select('*')
          .or(`user_id.is.null,user_id.eq.${user.id}`)
          .order('is_default', { ascending: false })
          .order('name', { ascending: true }),
        supabase
          .from('incomes')
          .select(`
            *,
            category:income_categories(*),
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

      if (incomesResult.error) {
        console.error('Error fetching incomes:', incomesResult.error);
        if (showLoader) setError(incomesResult.error.message);
        setIncomes([]);
      } else {
        setIncomes(incomesResult.data || []);
      }
    } catch (err) {
      console.error('Error loading incomes data:', err);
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
      setIncomes([]);
      setCategories([]);
      return;
    }

    timeoutId = setTimeout(() => {
      if (isMounted) {
        console.warn('Incomes loading timeout - stopping loader');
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

  // Create a new income
  const createIncome = async (data: CreateIncomeData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Insert income record
      const { error: insertError } = await supabase
        .from('incomes')
        .insert({
          user_id: user.id,
          date: data.date,
          category_id: data.category_id,
          amount: data.amount,
          bank_id: data.bank_id,
          note: data.note || null,
        });

      if (insertError) throw insertError;

      // Update bank balance
      const { data: bankData, error: bankFetchError } = await supabase
        .from('banks')
        .select('balance')
        .eq('id', data.bank_id)
        .single();

      if (bankFetchError) throw bankFetchError;

      const { error: bankUpdateError } = await supabase
        .from('banks')
        .update({ balance: bankData.balance + data.amount })
        .eq('id', data.bank_id);

      if (bankUpdateError) throw bankUpdateError;

      await refreshIncomes();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update an income
  const updateIncome = async (id: string, data: UpdateIncomeData, oldIncome: Income): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Calculate balance adjustments if amount or bank changed
      const amountChanged = data.amount !== undefined && data.amount !== oldIncome.amount;
      const bankChanged = data.bank_id !== undefined && data.bank_id !== oldIncome.bank_id;

      // Update income record
      const { error: updateError } = await supabase
        .from('incomes')
        .update(data)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Only adjust bank balances if this is NOT an imported transaction
      // and either the amount or bank changed
      if (!oldIncome.is_imported && (amountChanged || bankChanged)) {
        // Remove old amount from old bank (only if old bank exists)
        if (oldIncome.bank_id) {
          const { data: oldBankData, error: oldBankFetchError } = await supabase
            .from('banks')
            .select('balance')
            .eq('id', oldIncome.bank_id)
            .single();

          if (oldBankFetchError) throw oldBankFetchError;

          const { error: oldBankUpdateError } = await supabase
            .from('banks')
            .update({ balance: oldBankData.balance - oldIncome.amount })
            .eq('id', oldIncome.bank_id);

          if (oldBankUpdateError) throw oldBankUpdateError;
        }

        // Add new amount to new bank (only if new bank exists)
        const newBankId = data.bank_id || oldIncome.bank_id;
        const newAmount = data.amount !== undefined ? data.amount : oldIncome.amount;

        if (newBankId) {
          const { data: newBankData, error: newBankFetchError } = await supabase
            .from('banks')
            .select('balance')
            .eq('id', newBankId)
            .single();

          if (newBankFetchError) throw newBankFetchError;

          const { error: newBankUpdateError } = await supabase
            .from('banks')
            .update({ balance: newBankData.balance + newAmount })
            .eq('id', newBankId);

          if (newBankUpdateError) throw newBankUpdateError;
        }
      }

      await refreshIncomes();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete an income
  const deleteIncome = async (income: Income): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Delete income record
      const { error: deleteError } = await supabase
        .from('incomes')
        .delete()
        .eq('id', income.id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      // Only update bank balance if this is NOT an imported transaction and has a bank_id
      if (!income.is_imported && income.bank_id) {
        const { data: bankData, error: bankFetchError } = await supabase
          .from('banks')
          .select('balance')
          .eq('id', income.bank_id)
          .single();

        if (bankFetchError) throw bankFetchError;

        const { error: bankUpdateError } = await supabase
          .from('banks')
          .update({ balance: bankData.balance - income.amount })
          .eq('id', income.bank_id);

        if (bankUpdateError) throw bankUpdateError;
      }

      await refreshIncomes();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Check if a category with the given name already exists
  const checkCategoryExists = (name: string, excludeId?: string): IncomeCategory | undefined => {
    const normalizedName = name.trim().toLowerCase();
    return categories.find(
      (c) => c.name.toLowerCase() === normalizedName && c.id !== excludeId
    );
  };

  // Create a custom category
  const createCategory = async (data: CreateCategoryData): Promise<{ success: boolean; error?: string; category?: IncomeCategory; existingCategory?: IncomeCategory }> => {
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
        .from('income_categories')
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
  ): Promise<{ success: boolean; error?: string; mergeRequired?: boolean; targetCategory?: IncomeCategory }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    // Check if category exists
    const category = categories.find(c => c.id === categoryId);
    if (!category) {
      return { success: false, error: 'Categoria non trovata' };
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
        .from('income_categories')
        .update(updateData)
        .eq('id', categoryId);

      if (!category.is_default) {
        query = query.eq('user_id', user.id);
      }

      const { error: updateError } = await query;

      if (updateError) throw updateError;

      await refreshCategories();
      await refreshIncomes();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella modifica della categoria' };
    }
  };

  // Merge two categories: move all incomes from sourceId to targetId, then delete source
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

    try {
      // 1. Update all incomes from source category to target category
      const { error: updateIncomesError } = await supabase
        .from('incomes')
        .update({ category_id: targetCategoryId })
        .eq('category_id', sourceCategoryId)
        .eq('user_id', user.id);

      if (updateIncomesError) throw updateIncomesError;

      // 2. Delete the source category
      let deleteQuery = supabase
        .from('income_categories')
        .delete()
        .eq('id', sourceCategoryId);

      if (!sourceCategory.is_default) {
        deleteQuery = deleteQuery.eq('user_id', user.id);
      }

      const { error: deleteError } = await deleteQuery;

      if (deleteError) throw deleteError;

      await refreshCategories();
      await refreshIncomes();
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

  // Import incomes from CSV data
  const importFromCsv = async (rows: CsvImportRow[], bankId?: string): Promise<ImportResult> => {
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
        .from('income_categories')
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
      const incomesToInsert: Array<{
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
              .from('income_categories')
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
          incomesToInsert.push({
            user_id: user.id,
            date: formattedDate,
            category_id: categoryId,
            amount: row.amount,
            bank_id: bankId || null,
            note: 'Importato da CSV',
            is_imported: true,
          });

        } catch (err) {
          errors.push(`Riga ${rowNum}: Errore imprevisto`);
        }
      }

      // Batch insert all incomes at once
      if (incomesToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('incomes')
          .insert(incomesToInsert);

        if (insertError) {
          errors.push(`Errore inserimento batch: ${insertError.message}`);
        } else {
          imported = incomesToInsert.length;
        }
      }

      // Refresh data - with error handling to prevent hanging
      try {
        await Promise.all([refreshCategories(), refreshIncomes()]);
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
  const parseCsv = (content: string): { rows: CsvImportRow[]; errors: string[] } => {
    const lines = content.trim().split(/\r?\n/);
    const rows: CsvImportRow[] = [];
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
                          header.some(h => h.includes('entrata') || h.includes('categoria') || h.includes('category'));

    const startIndex = hasValidHeader ? 1 : 0;

    if (!hasValidHeader) {
      errors.push('Intestazione non riconosciuta. Assumendo ordine: DATA, TOTALE, ENTRATA');
    }

    // Find column indices
    let dateIdx = 0, amountIdx = 1, categoryIdx = 2;
    if (hasValidHeader) {
      dateIdx = header.findIndex(h => h.includes('data'));
      amountIdx = header.findIndex(h => h.includes('totale') || h.includes('importo') || h.includes('amount'));
      categoryIdx = header.findIndex(h => h.includes('entrata') || h.includes('categoria') || h.includes('category'));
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

    return incomes
      .filter((income) => {
        const incomeDate = new Date(income.date);
        return incomeDate.getMonth() === currentMonth && incomeDate.getFullYear() === currentYear;
      })
      .reduce((sum, income) => sum + income.amount, 0);
  }, [incomes]);

  // Calculate total for previous month
  const previousMonthTotal = useMemo(() => {
    const now = new Date();
    const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

    return incomes
      .filter((income) => {
        const incomeDate = new Date(income.date);
        return incomeDate.getMonth() === prevMonth && incomeDate.getFullYear() === prevYear;
      })
      .reduce((sum, income) => sum + income.amount, 0);
  }, [incomes]);

  // Group incomes by category for current month
  const incomesByCategory = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const grouped: Record<string, { category: IncomeCategory; total: number; count: number }> = {};

    incomes
      .filter((income) => {
        const incomeDate = new Date(income.date);
        return incomeDate.getMonth() === currentMonth && incomeDate.getFullYear() === currentYear;
      })
      .forEach((income) => {
        if (income.category) {
          if (!grouped[income.category.id]) {
            grouped[income.category.id] = {
              category: income.category,
              total: 0,
              count: 0,
            };
          }
          grouped[income.category.id].total += income.amount;
          grouped[income.category.id].count += 1;
        }
      });

    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [incomes]);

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

    // Check if there are any incomes using this category
    const { count, error: countError } = await supabase
      .from('incomes')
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
        .from('income_categories')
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

  // Get incomes grouped by month for chart (last 6 months)
  const incomesByMonth = useMemo(() => {
    const months: { month: string; total: number; date: Date }[] = [];
    const now = new Date();

    // Generate last 6 months
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
      months.push({ month: monthKey, total: 0, date });
    }

    // Sum incomes for each month
    incomes.forEach((income) => {
      const incomeDate = new Date(income.date);
      const monthEntry = months.find(
        (m) => m.date.getMonth() === incomeDate.getMonth() && m.date.getFullYear() === incomeDate.getFullYear()
      );
      if (monthEntry) {
        monthEntry.total += income.amount;
      }
    });

    return months.map(({ month, total }) => ({ month, total }));
  }, [incomes]);

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      await Promise.all([refreshIncomes(), refreshCategories()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user, refreshIncomes, refreshCategories]);

  return {
    incomes,
    categories,
    loading,
    error,
    currentMonthTotal,
    previousMonthTotal,
    monthlyChange,
    incomesByCategory,
    createIncome,
    updateIncome,
    deleteIncome,
    createCategory,
    updateCategory,
    deleteCategory,
    mergeCategories,
    checkCategoryExists,
    importFromCsv,
    parseCsv,
    incomesByMonth,
    refreshIncomes,
    refreshCategories,
    reload,
  };
};

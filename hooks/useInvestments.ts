import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  isSheetConfigured,
  getLastSyncTime,
} from '../lib/priceService';
import type {
  Investment,
  InvestmentTransaction,
  InvestmentPriceUpdate,
  InvestmentDividend,
  InvestmentCategory,
  CreateInvestmentData,
  UpdateInvestmentData,
  CreateTransactionData,
  ClosePositionData,
  UpdatePriceData,
  CreateDividendData,
} from '../types/investment';

interface InvestmentWithCalculations extends Investment {
  transactions: InvestmentTransaction[];
  price_updates: InvestmentPriceUpdate[];
  dividends: InvestmentDividend[];
}

export const useInvestments = () => {
  const { user } = useAuth();
  const [investments, setInvestments] = useState<InvestmentWithCalculations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(getLastSyncTime());

  // Stable reference for user.id to use in callbacks (avoids dependency loops)
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = user?.id ?? null;

  // Helper to normalize floating point values (fixes precision errors like -8e-16)
  const normalizeNumber = (value: number, decimals: number = 8): number => {
    // If value is effectively zero, return 0
    if (Math.abs(value) < 0.0000001) return 0;
    // Round to specified decimal places
    return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
  };

  // Calculate investment metrics from transactions
  const calculateInvestmentMetrics = (
    investment: Investment,
    transactions: InvestmentTransaction[],
    priceUpdates: InvestmentPriceUpdate[],
    dividends: InvestmentDividend[]
  ): InvestmentWithCalculations => {
    const buyTransactions = transactions.filter(t => t.transaction_type === 'buy');
    const sellTransactions = transactions.filter(t => t.transaction_type === 'sell');

    // Total bought quantity and value
    const totalBoughtQty = buyTransactions.reduce((sum, t) => sum + t.quantity, 0);
    const totalBoughtValue = buyTransactions.reduce((sum, t) => sum + t.total_value, 0);
    const totalBuyFees = buyTransactions.reduce((sum, t) => sum + t.fees, 0);

    // Total sold quantity and value
    const totalSoldQty = sellTransactions.reduce((sum, t) => sum + t.quantity, 0);
    const totalSoldValue = sellTransactions.reduce((sum, t) => sum + t.total_value, 0);
    const totalSellFees = sellTransactions.reduce((sum, t) => sum + t.fees, 0);

    // Current quantity held (normalized to fix floating point errors)
    const totalQuantity = normalizeNumber(totalBoughtQty - totalSoldQty);

    // Average price (weighted average of buys)
    const averagePrice = totalBoughtQty > 0 ? normalizeNumber(totalBoughtValue / totalBoughtQty) : 0;

    // Total invested (for current holdings)
    const totalInvested = totalQuantity > 0
      ? normalizeNumber(averagePrice * totalQuantity + (totalBuyFees * (totalQuantity / totalBoughtQty || 0)))
      : 0;

    // Get current price (latest price update or last transaction price)
    const latestPriceUpdate = priceUpdates.sort(
      (a, b) => new Date(b.update_date).getTime() - new Date(a.update_date).getTime()
    )[0];

    const lastBuyTransaction = buyTransactions.sort(
      (a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
    )[0];

    const currentPrice = latestPriceUpdate?.price || lastBuyTransaction?.price_per_unit || 0;

    // Current value (0 if no quantity held)
    const currentValue = totalQuantity > 0 ? normalizeNumber(currentPrice * totalQuantity) : 0;

    // Unrealized P&L (for open positions - 0 if position is closed)
    const unrealizedPnl = totalQuantity > 0 ? normalizeNumber(currentValue - (averagePrice * totalQuantity)) : 0;
    const unrealizedPnlPercent = totalQuantity > 0 && averagePrice > 0
      ? normalizeNumber((unrealizedPnl / (averagePrice * totalQuantity)) * 100)
      : 0;

    // Realized P&L (from sells)
    const realizedPnl = normalizeNumber(totalSoldValue - (averagePrice * totalSoldQty) - totalSellFees);

    // Total fees
    const totalFees = normalizeNumber(totalBuyFees + totalSellFees);

    // Transaction dates
    const allTransactionDates = transactions.map(t => t.transaction_date).sort();
    const firstTransactionDate = allTransactionDates[0];
    const lastTransactionDate = allTransactionDates[allTransactionDates.length - 1];

    // Dividend calculations
    const totalDividendsGross = normalizeNumber(dividends.reduce((sum, d) => sum + d.gross_amount, 0));
    const totalDividendsNet = normalizeNumber(dividends.reduce((sum, d) => sum + d.net_amount, 0));
    const totalDividendsTax = normalizeNumber(dividends.reduce((sum, d) => sum + d.tax_withheld, 0));
    // Dividend yield = (Total dividends net / Total invested) * 100
    const dividendYield = totalInvested > 0 ? normalizeNumber((totalDividendsNet / totalInvested) * 100) : 0;

    return {
      ...investment,
      transactions,
      price_updates: priceUpdates,
      dividends,
      total_quantity: totalQuantity,
      average_price: averagePrice,
      total_invested: totalInvested,
      current_price: currentPrice,
      current_value: currentValue,
      total_fees: totalFees,
      unrealized_pnl: unrealizedPnl,
      unrealized_pnl_percent: unrealizedPnlPercent,
      realized_pnl: realizedPnl,
      first_transaction_date: firstTransactionDate,
      last_transaction_date: lastTransactionDate,
      total_dividends_gross: totalDividendsGross,
      total_dividends_net: totalDividendsNet,
      total_dividends_tax: totalDividendsTax,
      dividend_yield: dividendYield,
    };
  };

  // Fetch all investments with related data using a single query with joins
  const fetchInvestments = useCallback(async (userId: string) => {
    if (!userId) {
      console.log('[Investments] fetchInvestments called but no userId');
      return;
    }

    const fetchStart = Date.now();
    console.log('[Investments] fetchInvestments starting for userId:', userId);

    try {
      // Single query with nested selects (Supabase handles the joins)
      console.log('[Investments] Executing Supabase query...');
      const { data: investmentsData, error: investmentsError } = await supabase
        .from('investments')
        .select(`
          *,
          transactions:investment_transactions(*),
          price_updates:investment_price_updates(*),
          dividends:investment_dividends(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      const queryTime = Date.now() - fetchStart;
      console.log(`[Investments] Query completed in ${queryTime}ms`);

      if (investmentsError) {
        console.error('[Investments] Query error:', investmentsError);
        throw investmentsError;
      }

      if (!investmentsData || investmentsData.length === 0) {
        console.log('[Investments] No investments found');
        setInvestments([]);
        return;
      }

      console.log(`[Investments] Found ${investmentsData.length} investments, calculating metrics...`);

      // Calculate metrics for each investment
      const investmentsWithMetrics = investmentsData.map(investment => {
        const transactions = (investment.transactions || []).sort(
          (a: InvestmentTransaction, b: InvestmentTransaction) =>
            new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime()
        );
        const priceUpdates = (investment.price_updates || []).sort(
          (a: InvestmentPriceUpdate, b: InvestmentPriceUpdate) =>
            new Date(b.update_date).getTime() - new Date(a.update_date).getTime()
        );
        const dividends = (investment.dividends || []).sort(
          (a: InvestmentDividend, b: InvestmentDividend) =>
            new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()
        );
        return calculateInvestmentMetrics(investment, transactions, priceUpdates, dividends);
      });

      const totalTime = Date.now() - fetchStart;
      console.log(`[Investments] All processing completed in ${totalTime}ms`);
      setInvestments(investmentsWithMetrics);
    } catch (err) {
      console.error('[Investments] Error in fetchInvestments:', err);
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    }
  }, []);

  // Track if we've already loaded for this user
  const loadedUserRef = useRef<string | null>(null);

  // Initial fetch - only runs when user changes
  useEffect(() => {
    let isMounted = true;
    let timeoutId: NodeJS.Timeout;
    const startTime = Date.now();

    console.log('[Investments] ========== LOAD START ==========');
    console.log('[Investments] User:', user?.email || 'null');

    const loadData = async () => {
      if (!user) {
        console.log('[Investments] No user, clearing data');
        if (isMounted) {
          setLoading(false);
          setInvestments([]);
          loadedUserRef.current = null;
        }
        return;
      }

      // Skip if already loaded for this user
      if (loadedUserRef.current === user.id) {
        console.log('[Investments] Already loaded for this user, skipping');
        setLoading(false);
        return;
      }

      timeoutId = setTimeout(() => {
        if (isMounted) {
          const elapsed = Date.now() - startTime;
          console.warn(`[Investments] TIMEOUT after ${elapsed}ms`);
          setLoading(false);
          setError('Timeout nel caricamento. Verifica la connessione.');
        }
      }, 15000); // 15 seconds timeout for better mobile UX

      try {
        console.log('[Investments] Starting data fetch...');
        setLoading(true);
        setError(null);
        await fetchInvestments(user.id);
        const elapsed = Date.now() - startTime;
        console.log(`[Investments] Fetch completed in ${elapsed}ms`);
        loadedUserRef.current = user.id;
      } catch (err) {
        if (isMounted) {
          const elapsed = Date.now() - startTime;
          console.error(`[Investments] Error after ${elapsed}ms:`, err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
        }
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          console.log('[Investments] Setting loading=false');
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Refresh without loading spinner
  const refreshInvestments = useCallback(async () => {
    if (userIdRef.current) {
      await fetchInvestments(userIdRef.current);
    }
  }, [fetchInvestments]);

  // Create a new investment with initial transaction
  const createInvestment = async (data: CreateInvestmentData): Promise<{ success: boolean; error?: string; investment?: Investment }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Create investment
      const { data: newInvestment, error: investmentError } = await supabase
        .from('investments')
        .insert({
          user_id: user.id,
          asset_name: data.asset_name,
          isin_ticker: data.isin_ticker.toUpperCase(),
          category: data.category,
          broker: data.broker || null,
          notes: data.notes || null,
          status: 'open',
        })
        .select()
        .single();

      if (investmentError) throw investmentError;

      // Create initial buy transaction
      const totalValue = data.quantity * data.price_per_unit;
      const { error: transactionError } = await supabase
        .from('investment_transactions')
        .insert({
          investment_id: newInvestment.id,
          transaction_type: 'buy',
          transaction_date: data.transaction_date,
          quantity: data.quantity,
          price_per_unit: data.price_per_unit,
          total_value: totalValue,
          fees: data.fees,
        });

      if (transactionError) throw transactionError;

      // Create initial price update
      const { error: priceError } = await supabase
        .from('investment_price_updates')
        .insert({
          investment_id: newInvestment.id,
          price: data.price_per_unit,
          update_date: new Date().toISOString(),
          source: 'manual',
        });

      if (priceError) throw priceError;

      await refreshInvestments();
      return { success: true, investment: newInvestment };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update investment details
  const updateInvestment = async (id: string, data: UpdateInvestmentData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const updateData: Record<string, unknown> = {};
      if (data.asset_name !== undefined) updateData.asset_name = data.asset_name;
      if (data.isin_ticker !== undefined) updateData.isin_ticker = data.isin_ticker.toUpperCase();
      if (data.category !== undefined) updateData.category = data.category;
      if (data.broker !== undefined) updateData.broker = data.broker || null;
      if (data.notes !== undefined) updateData.notes = data.notes || null;
      if (data.status !== undefined) updateData.status = data.status;

      const { error: updateError } = await supabase
        .from('investments')
        .update(updateData)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete investment
  const deleteInvestment = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Delete price updates first
      await supabase
        .from('investment_price_updates')
        .delete()
        .eq('investment_id', id);

      // Delete transactions
      await supabase
        .from('investment_transactions')
        .delete()
        .eq('investment_id', id);

      // Delete investment
      const { error: deleteError } = await supabase
        .from('investments')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Add transaction (buy or sell)
  const addTransaction = async (data: CreateTransactionData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const investment = investments.find(i => i.id === data.investment_id);
      if (!investment) return { success: false, error: 'Investimento non trovato' };

      // Validate sell quantity
      if (data.transaction_type === 'sell') {
        if (data.quantity > (investment.total_quantity || 0)) {
          return { success: false, error: 'Quantità da vendere superiore a quella posseduta' };
        }
      }

      const totalValue = data.quantity * data.price_per_unit;

      const { error: transactionError } = await supabase
        .from('investment_transactions')
        .insert({
          investment_id: data.investment_id,
          transaction_type: data.transaction_type,
          transaction_date: data.transaction_date,
          quantity: data.quantity,
          price_per_unit: data.price_per_unit,
          total_value: totalValue,
          fees: data.fees,
          notes: data.notes || null,
        });

      if (transactionError) throw transactionError;

      // If selling all, update status to closed
      if (data.transaction_type === 'sell') {
        const remainingQty = (investment.total_quantity || 0) - data.quantity;
        if (remainingQty === 0) {
          await supabase
            .from('investments')
            .update({ status: 'closed' })
            .eq('id', data.investment_id);
        } else if (remainingQty < (investment.total_quantity || 0)) {
          await supabase
            .from('investments')
            .update({ status: 'partial' })
            .eq('id', data.investment_id);
        }
      } else {
        // If buying and was closed/partial, set to open
        if (investment.status !== 'open') {
          await supabase
            .from('investments')
            .update({ status: 'open' })
            .eq('id', data.investment_id);
        }
      }

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione della transazione' };
    }
  };

  // Close position (sell all or partial)
  const closePosition = async (investmentId: string, data: ClosePositionData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    const investment = investments.find(i => i.id === investmentId);
    if (!investment) return { success: false, error: 'Investimento non trovato' };

    const quantityToSell = data.quantity || investment.total_quantity || 0;
    if (quantityToSell <= 0) return { success: false, error: 'Nessuna quantità da vendere' };
    if (quantityToSell > (investment.total_quantity || 0)) {
      return { success: false, error: 'Quantità da vendere superiore a quella posseduta' };
    }

    return addTransaction({
      investment_id: investmentId,
      transaction_type: 'sell',
      transaction_date: data.transaction_date,
      quantity: quantityToSell,
      price_per_unit: data.price_per_unit,
      fees: data.fees,
    });
  };

  // Update current price
  const updatePrice = async (investmentId: string, data: UpdatePriceData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: priceError } = await supabase
        .from('investment_price_updates')
        .insert({
          investment_id: investmentId,
          price: data.price,
          update_date: new Date().toISOString(),
          source: 'manual',
        });

      if (priceError) throw priceError;

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento del prezzo' };
    }
  };

  // Update price from auto-sync (API source)
  const updatePriceFromSync = async (investmentId: string, price: number): Promise<boolean> => {
    if (!user) return false;

    try {
      const { error: priceError } = await supabase
        .from('investment_price_updates')
        .insert({
          investment_id: investmentId,
          price: price,
          update_date: new Date().toISOString(),
          source: 'api',
        });

      return !priceError;
    } catch {
      return false;
    }
  };

  // Add dividend (also creates income entry if bank is selected)
  const addDividend = async (data: CreateDividendData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const netAmount = data.gross_amount - data.tax_withheld;

      // Find the investment to get asset name for the note
      const investment = investments.find(i => i.id === data.investment_id);
      const assetName = investment?.asset_name || 'Investimento';

      let incomeId: string | null = null;

      // Only create income entry and update bank if bank_id is provided
      if (data.bank_id) {
        // Find or get the "Dividendi" category
        const { data: categoryData, error: categoryError } = await supabase
          .from('income_categories')
          .select('id')
          .eq('name', 'Dividendi')
          .single();

        let categoryId = categoryData?.id;

        if (categoryError) {
          console.error('Dividend category not found, creating it...');
          // Create the category if it doesn't exist
          const { data: newCategory, error: createCategoryError } = await supabase
            .from('income_categories')
            .insert({ name: 'Dividendi', icon: '💰', is_default: true, user_id: null })
            .select('id')
            .single();

          if (createCategoryError) throw createCategoryError;
          categoryId = newCategory.id;
        }

        // Create income entry
        const { data: incomeData, error: incomeError } = await supabase
          .from('incomes')
          .insert({
            user_id: user.id,
            date: data.payment_date,
            category_id: categoryId,
            amount: netAmount,
            bank_id: data.bank_id,
            note: `Dividendo ${assetName}${data.notes ? ` - ${data.notes}` : ''}`,
          })
          .select('id')
          .single();

        if (incomeError) throw incomeError;
        incomeId = incomeData.id;

        // Update bank balance
        const { data: bankData, error: bankFetchError } = await supabase
          .from('banks')
          .select('balance')
          .eq('id', data.bank_id)
          .single();

        if (bankFetchError) throw bankFetchError;

        const { error: bankUpdateError } = await supabase
          .from('banks')
          .update({ balance: bankData.balance + netAmount })
          .eq('id', data.bank_id);

        if (bankUpdateError) throw bankUpdateError;
      }

      // Create dividend entry (linked to income if created)
      const { error: dividendError } = await supabase
        .from('investment_dividends')
        .insert({
          investment_id: data.investment_id,
          income_id: incomeId,
          payment_date: data.payment_date,
          ex_dividend_date: null,
          gross_amount: data.gross_amount,
          tax_withheld: data.tax_withheld,
          net_amount: netAmount,
          currency: data.currency || 'EUR',
          notes: data.notes || null,
        });

      if (dividendError) throw dividendError;

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiunta del dividendo' };
    }
  };

  // Update a transaction
  const updateTransaction = async (
    transactionId: string,
    data: {
      transaction_date?: string;
      quantity?: number;
      price_per_unit?: number;
      fees?: number;
      notes?: string;
    }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Get the existing transaction to find investment_id
      const { data: existingTx, error: fetchError } = await supabase
        .from('investment_transactions')
        .select('investment_id, quantity, price_per_unit')
        .eq('id', transactionId)
        .single();

      if (fetchError || !existingTx) {
        return { success: false, error: 'Transazione non trovata' };
      }

      // Calculate total_value if quantity or price changed
      const quantity = data.quantity ?? existingTx.quantity;
      const pricePerUnit = data.price_per_unit ?? existingTx.price_per_unit;
      const totalValue = quantity * pricePerUnit;

      const updateData: Record<string, unknown> = { total_value: totalValue };
      if (data.transaction_date !== undefined) updateData.transaction_date = data.transaction_date;
      if (data.quantity !== undefined) updateData.quantity = data.quantity;
      if (data.price_per_unit !== undefined) updateData.price_per_unit = data.price_per_unit;
      if (data.fees !== undefined) updateData.fees = data.fees;
      if (data.notes !== undefined) updateData.notes = data.notes || null;

      const { error: updateError } = await supabase
        .from('investment_transactions')
        .update(updateData)
        .eq('id', transactionId);

      if (updateError) throw updateError;

      // Update investment status
      await updateInvestmentStatusFromDb(existingTx.investment_id);

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete a transaction
  const deleteTransaction = async (transactionId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Get the transaction to find investment_id
      const { data: existingTx, error: fetchError } = await supabase
        .from('investment_transactions')
        .select('investment_id')
        .eq('id', transactionId)
        .single();

      if (fetchError || !existingTx) {
        return { success: false, error: 'Transazione non trovata' };
      }

      const { error: deleteError } = await supabase
        .from('investment_transactions')
        .delete()
        .eq('id', transactionId);

      if (deleteError) throw deleteError;

      // Update investment status
      await updateInvestmentStatusFromDb(existingTx.investment_id);

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Delete dividend (also deletes associated income and reverts bank balance)
  const deleteDividend = async (dividendId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      // Get the dividend to find the linked income
      const { data: dividendData, error: fetchError } = await supabase
        .from('investment_dividends')
        .select('income_id, net_amount')
        .eq('id', dividendId)
        .single();

      if (fetchError) throw fetchError;

      // If there's a linked income, delete it and revert bank balance
      if (dividendData.income_id) {
        // Get the income to find the bank
        const { data: incomeData, error: incomeFetchError } = await supabase
          .from('incomes')
          .select('bank_id, amount')
          .eq('id', dividendData.income_id)
          .single();

        if (!incomeFetchError && incomeData) {
          // Revert bank balance
          const { data: bankData, error: bankFetchError } = await supabase
            .from('banks')
            .select('balance')
            .eq('id', incomeData.bank_id)
            .single();

          if (!bankFetchError && bankData) {
            await supabase
              .from('banks')
              .update({ balance: bankData.balance - incomeData.amount })
              .eq('id', incomeData.bank_id);
          }

          // Delete the income
          await supabase
            .from('incomes')
            .delete()
            .eq('id', dividendData.income_id);
        }
      }

      // Delete the dividend
      const { error: deleteError } = await supabase
        .from('investment_dividends')
        .delete()
        .eq('id', dividendId);

      if (deleteError) throw deleteError;

      await refreshInvestments();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione del dividendo' };
    }
  };

  // Manual sync prices from Google Sheet (loads investments from DB to avoid stale state)
  const syncPricesFromSheet = useCallback(async (): Promise<{ success: boolean; updated: number; error?: string }> => {
    if (!user) return { success: false, updated: 0, error: 'Utente non autenticato' };

    if (!isSheetConfigured()) {
      return { success: false, updated: 0, error: 'Google Sheet non configurato' };
    }

    try {
      const { fetchPricesFromSheet } = await import('../lib/priceService');
      const prices = await fetchPricesFromSheet(true);

      if (prices.size === 0) {
        return { success: false, updated: 0, error: 'Nessun prezzo trovato nel foglio' };
      }

      // Load investments from DB to avoid dependency on state
      const { data: dbInvestments, error: fetchError } = await supabase
        .from('investments')
        .select('id, isin_ticker, status')
        .eq('user_id', user.id)
        .in('status', ['open', 'partial']);

      if (fetchError || !dbInvestments) {
        return { success: false, updated: 0, error: 'Errore nel recupero investimenti' };
      }

      // Get current prices for comparison
      const { data: priceUpdates } = await supabase
        .from('investment_price_updates')
        .select('investment_id, price, update_date')
        .in('investment_id', dbInvestments.map(i => i.id))
        .order('update_date', { ascending: false });

      // Build map of latest prices
      const currentPrices = new Map<string, number>();
      priceUpdates?.forEach(pu => {
        if (!currentPrices.has(pu.investment_id)) {
          currentPrices.set(pu.investment_id, pu.price);
        }
      });

      let updatedCount = 0;

      for (const inv of dbInvestments) {
        const ticker = inv.isin_ticker.toUpperCase();
        const priceData = prices.get(ticker);

        if (priceData && priceData.price > 0) {
          const currentPrice = currentPrices.get(inv.id) || 0;
          // Only update if price changed significantly (> 0.01%)
          if (Math.abs(priceData.price - currentPrice) / Math.max(currentPrice, 0.01) > 0.0001 || currentPrice === 0) {
            const success = await updatePriceFromSync(inv.id, priceData.price);
            if (success) updatedCount++;
          }
        }
      }

      if (updatedCount > 0) {
        await refreshInvestments();
      }

      setLastSyncTime(new Date());
      return { success: true, updated: updatedCount };
    } catch (err) {
      console.error('Error syncing prices:', err);
      return { success: false, updated: 0, error: err instanceof Error ? err.message : 'Errore nella sincronizzazione' };
    }
  }, [user, refreshInvestments]);

  // Check if sheet is configured (for UI) - simple boolean, recalculated only when needed
  const isSheetConfiguredState = useMemo(() => {
    try {
      return isSheetConfigured();
    } catch {
      return false;
    }
  }, []);

  // Import row data with optional sell transaction
  interface ImportRowData extends CreateInvestmentData {
    sell_date?: string;
    sell_price?: number;
    sell_fees?: number;
  }

  // Load all user investments into a map for fast lookup (for bulk imports)
  const loadInvestmentsMap = async (): Promise<Map<string, Investment>> => {
    const map = new Map<string, Investment>();
    if (!user) return map;

    const { data, error } = await supabase
      .from('investments')
      .select('*')
      .eq('user_id', user.id);

    if (error || !data) return map;

    for (const inv of data) {
      // Store with uppercase ticker as key
      map.set(inv.isin_ticker.toUpperCase().trim(), inv as Investment);
    }

    return map;
  };

  // Add transaction directly to database (bypasses local state check)
  const addTransactionDirect = async (
    investmentId: string,
    type: 'buy' | 'sell',
    date: string,
    quantity: number,
    pricePerUnit: number,
    fees: number,
    notes?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const totalValue = quantity * pricePerUnit;

      const { error: transactionError } = await supabase
        .from('investment_transactions')
        .insert({
          investment_id: investmentId,
          transaction_type: type,
          transaction_date: date,
          quantity: quantity,
          price_per_unit: pricePerUnit,
          total_value: totalValue,
          fees: fees,
          notes: notes || null,
        });

      if (transactionError) throw transactionError;
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella transazione' };
    }
  };

  // Helper to check if a number is effectively zero (handles floating point precision)
  const isEffectivelyZero = (value: number): boolean => {
    return Math.abs(value) < 0.0000001; // Tolerance for floating point errors
  };

  // Update investment status based on transactions
  const updateInvestmentStatusFromDb = async (investmentId: string): Promise<void> => {
    // Get all transactions for this investment
    const { data: transactions, error } = await supabase
      .from('investment_transactions')
      .select('transaction_type, quantity')
      .eq('investment_id', investmentId);

    if (error || !transactions) return;

    // Calculate total bought and sold
    let totalBought = 0;
    let totalSold = 0;

    for (const t of transactions) {
      if (t.transaction_type === 'buy') {
        totalBought += t.quantity;
      } else {
        totalSold += t.quantity;
      }
    }

    const remaining = totalBought - totalSold;

    // Determine status (use tolerance for floating point comparison)
    let status: 'open' | 'closed' | 'partial';
    if (isEffectivelyZero(remaining)) {
      status = 'closed';
    } else if (totalSold > 0 && remaining > 0) {
      status = 'partial';
    } else {
      status = 'open';
    }

    // Update status
    await supabase
      .from('investments')
      .update({ status })
      .eq('id', investmentId);
  };

  // Bulk import from CSV - checks for existing assets by ticker
  const importFromCsv = async (rows: ImportRowData[]): Promise<{ success: boolean; imported: number; updated: number; errors: string[] }> => {
    if (!user) return { success: false, imported: 0, updated: 0, errors: ['Utente non autenticato'] };

    const errors: string[] = [];
    let imported = 0;
    let updated = 0;

    // Load all existing investments into a map ONCE (much faster for large imports)
    const existingInvestmentsMap = await loadInvestmentsMap();

    // Track newly created investments during this import (to handle duplicates in same file)
    const newlyCreatedMap = new Map<string, Investment>();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const normalizedTicker = row.isin_ticker.toUpperCase().trim();

      // Check if ticker exists in DB or was just created in this import
      let existingInvestment = existingInvestmentsMap.get(normalizedTicker) || newlyCreatedMap.get(normalizedTicker);

      if (existingInvestment) {
        // Asset already exists - add buy transaction directly
        const buyResult = await addTransactionDirect(
          existingInvestment.id,
          'buy',
          row.transaction_date,
          row.quantity,
          row.price_per_unit,
          row.fees,
          row.notes
        );

        if (!buyResult.success) {
          errors.push(`Riga ${i + 1} (${normalizedTicker}): ${buyResult.error}`);
          continue;
        }

        updated++;

        // If sell data is provided, add sell transaction directly
        if (row.sell_date && row.sell_price !== undefined && row.sell_price > 0) {
          const sellResult = await addTransactionDirect(
            existingInvestment.id,
            'sell',
            row.sell_date,
            row.quantity,
            row.sell_price,
            row.sell_fees || 0,
            row.notes ? `Vendita - ${row.notes}` : 'Vendita da import CSV'
          );

          if (!sellResult.success) {
            errors.push(`Riga ${i + 1} (${normalizedTicker}) vendita: ${sellResult.error}`);
          }
        }

        // Update investment status based on all transactions
        await updateInvestmentStatusFromDb(existingInvestment.id);

      } else {
        // New asset - create investment
        const result = await createInvestment(row);
        if (!result.success || !result.investment) {
          errors.push(`Riga ${i + 1} (${normalizedTicker}): ${result.error}`);
          continue;
        }

        // Add to newly created map for future rows in this import
        newlyCreatedMap.set(normalizedTicker, result.investment);

        imported++;

        // If sell data is provided, add sell transaction directly
        if (row.sell_date && row.sell_price !== undefined && row.sell_price > 0) {
          const sellResult = await addTransactionDirect(
            result.investment.id,
            'sell',
            row.sell_date,
            row.quantity,
            row.sell_price,
            row.sell_fees || 0,
            row.notes ? `Vendita - ${row.notes}` : 'Vendita da import CSV'
          );

          if (!sellResult.success) {
            errors.push(`Riga ${i + 1} (${normalizedTicker}) vendita: ${sellResult.error}`);
          } else {
            // Update investment status to closed since we sold everything
            await updateInvestmentStatusFromDb(result.investment.id);
          }
        }
      }
    }

    // Refresh to show updated data
    await refreshInvestments();

    return { success: errors.length === 0, imported, updated, errors };
  };

  // Calculated values
  const openInvestments = useMemo(() =>
    investments.filter(i => i.status === 'open' || i.status === 'partial'),
    [investments]
  );

  const closedInvestments = useMemo(() =>
    investments.filter(i => i.status === 'closed'),
    [investments]
  );

  const totalInvested = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.total_invested || 0), 0),
    [openInvestments]
  );

  const totalCurrentValue = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.current_value || 0), 0),
    [openInvestments]
  );

  const totalUnrealizedPnl = useMemo(() =>
    openInvestments.reduce((sum, i) => sum + (i.unrealized_pnl || 0), 0),
    [openInvestments]
  );

  const totalUnrealizedPnlPercent = useMemo(() => {
    const totalCost = openInvestments.reduce((sum, i) => sum + ((i.average_price || 0) * (i.total_quantity || 0)), 0);
    return totalCost > 0 ? (totalUnrealizedPnl / totalCost) * 100 : 0;
  }, [openInvestments, totalUnrealizedPnl]);

  const totalRealizedPnl = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.realized_pnl || 0), 0),
    [investments]
  );

  const totalFees = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_fees || 0), 0),
    [investments]
  );

  const totalDividendsGross = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_gross || 0), 0),
    [investments]
  );

  const totalDividendsNet = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_net || 0), 0),
    [investments]
  );

  const totalDividendsTax = useMemo(() =>
    investments.reduce((sum, i) => sum + (i.total_dividends_tax || 0), 0),
    [investments]
  );

  // Group by category
  const investmentsByCategory = useMemo(() => {
    const grouped: Record<InvestmentCategory, {
      category: InvestmentCategory;
      count: number;
      totalValue: number;
      totalInvested: number;
      pnl: number;
      pnlPercent: number;
    }> = {} as Record<InvestmentCategory, {
      category: InvestmentCategory;
      count: number;
      totalValue: number;
      totalInvested: number;
      pnl: number;
      pnlPercent: number;
    }>;

    openInvestments.forEach(inv => {
      if (!grouped[inv.category]) {
        grouped[inv.category] = {
          category: inv.category,
          count: 0,
          totalValue: 0,
          totalInvested: 0,
          pnl: 0,
          pnlPercent: 0,
        };
      }
      grouped[inv.category].count++;
      grouped[inv.category].totalValue += inv.current_value || 0;
      grouped[inv.category].totalInvested += inv.total_invested || 0;
      grouped[inv.category].pnl += inv.unrealized_pnl || 0;
    });

    // Calculate percentage for each category
    Object.values(grouped).forEach(cat => {
      cat.pnlPercent = cat.totalInvested > 0 ? (cat.pnl / cat.totalInvested) * 100 : 0;
    });

    return Object.values(grouped).sort((a, b) => b.totalValue - a.totalValue);
  }, [openInvestments]);

  // Best and worst performers
  const bestPerformer = useMemo(() => {
    if (openInvestments.length === 0) return null;
    return openInvestments.reduce((best, inv) =>
      (inv.unrealized_pnl_percent || 0) > (best.unrealized_pnl_percent || 0) ? inv : best
    );
  }, [openInvestments]);

  const worstPerformer = useMemo(() => {
    if (openInvestments.length === 0) return null;
    return openInvestments.reduce((worst, inv) =>
      (inv.unrealized_pnl_percent || 0) < (worst.unrealized_pnl_percent || 0) ? inv : worst
    );
  }, [openInvestments]);

  // Import dividends from CSV
  interface DividendImportRow {
    ticker: string;
    date: string;
    net_amount: number;
  }

  const importDividendsFromCsv = useCallback(async (rows: DividendImportRow[]): Promise<{ success: boolean; imported: number; errors: string[] }> => {
    if (!user) return { success: false, imported: 0, errors: ['Utente non autenticato'] };

    const errors: string[] = [];
    let imported = 0;

    // Load investments map from database (not from state to avoid stale references)
    const investmentMap = await loadInvestmentsMap();

    // Find or create the "Dividendi" income category
    let dividendCategoryId: string | null = null;
    const { data: categoryData } = await supabase
      .from('income_categories')
      .select('id')
      .eq('name', 'Dividendi')
      .single();

    if (categoryData) {
      dividendCategoryId = categoryData.id;
    } else {
      // Create the category if it doesn't exist
      const { data: newCategory } = await supabase
        .from('income_categories')
        .insert({ name: 'Dividendi', icon: '💰', is_default: true, user_id: null })
        .select('id')
        .single();

      if (newCategory) {
        dividendCategoryId = newCategory.id;
      }
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const ticker = row.ticker.toUpperCase().trim();

      // Find investment by ticker
      const investment = investmentMap.get(ticker);
      if (!investment) {
        errors.push(`${ticker}: Investimento non trovato`);
        continue;
      }

      try {
        // Create income entry first
        let incomeId: string | null = null;
        if (dividendCategoryId) {
          const { data: incomeData, error: incomeError } = await supabase
            .from('incomes')
            .insert({
              user_id: user.id,
              date: row.date,
              category_id: dividendCategoryId,
              amount: row.net_amount,
              bank_id: null,
              note: `Dividendo ${investment.asset_name} (importato da CSV)`,
            })
            .select('id')
            .single();

          if (incomeError) {
            errors.push(`${ticker} (${row.date}): Errore creazione entrata - ${incomeError.message}`);
            continue;
          }
          incomeId = incomeData?.id || null;
        }

        // Create dividend entry linked to income
        const { error: dividendError } = await supabase
          .from('investment_dividends')
          .insert({
            investment_id: investment.id,
            income_id: incomeId,
            payment_date: row.date,
            ex_dividend_date: null,
            gross_amount: row.net_amount,
            tax_withheld: 0,
            net_amount: row.net_amount,
            currency: 'EUR',
            notes: 'Importato da CSV',
          });

        if (dividendError) {
          // If dividend creation fails, delete the income we just created
          if (incomeId) {
            await supabase.from('incomes').delete().eq('id', incomeId);
          }
          errors.push(`${ticker} (${row.date}): ${dividendError.message}`);
          continue;
        }

        imported++;
      } catch (err) {
        errors.push(`${ticker}: ${err instanceof Error ? err.message : 'Errore'}`);
      }
    }

    // Refresh to show updated data
    await refreshInvestments();

    return { success: errors.length === 0, imported, errors };
  }, [user, refreshInvestments]);

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!userIdRef.current) return;
    setLoading(true);
    setError(null);
    loadedUserRef.current = null;

    try {
      await fetchInvestments(userIdRef.current);
      loadedUserRef.current = userIdRef.current;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [fetchInvestments]);

  return {
    investments,
    openInvestments,
    closedInvestments,
    loading,
    error,
    // Stats
    totalInvested,
    totalCurrentValue,
    totalUnrealizedPnl,
    totalUnrealizedPnlPercent,
    totalRealizedPnl,
    totalFees,
    totalDividendsGross,
    totalDividendsNet,
    totalDividendsTax,
    investmentsByCategory,
    bestPerformer,
    worstPerformer,
    // Price sync
    isSheetConfigured: isSheetConfiguredState,
    lastSyncTime,
    syncPricesFromSheet,
    // Actions
    createInvestment,
    updateInvestment,
    deleteInvestment,
    addTransaction,
    closePosition,
    updatePrice,
    addDividend,
    deleteDividend,
    updateTransaction,
    deleteTransaction,
    importFromCsv,
    importDividendsFromCsv,
    refreshInvestments,
    reload,
  };
};

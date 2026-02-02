import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Bank, BankTransfer, CreateBankData, UpdateBankData, CreateTransferData } from '../types/bank';

export const useBanks = () => {
  const { user } = useAuth();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [transfers, setTransfers] = useState<BankTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh banks without showing loading spinner (for after operations)
  const refreshBanks = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('banks')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (fetchError) throw fetchError;
      setBanks(data || []);
    } catch (err) {
      console.error('Error refreshing banks:', err);
    }
  }, [user]);

  // Refresh transfers without showing loading spinner
  const refreshTransfers = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('bank_transfers')
        .select(`
          *,
          from_bank:banks!bank_transfers_from_bank_id_fkey(*),
          to_bank:banks!bank_transfers_to_bank_id_fkey(*)
        `)
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (fetchError) throw fetchError;
      setTransfers(data || []);
    } catch (err) {
      console.error('Error refreshing transfers:', err);
    }
  }, [user]);

  // Track if we've already loaded for this user
  const loadedUserRef = useRef<string | null>(null);

  // Initial fetch
  useEffect(() => {
    let isMounted = true;
    let timeoutId: NodeJS.Timeout;

    const loadData = async () => {
      // If no user, just stop loading and return
      if (!user) {
        if (isMounted) {
          setLoading(false);
          setBanks([]);
          setTransfers([]);
          loadedUserRef.current = null;
        }
        return;
      }

      // Skip if already loaded for this user
      if (loadedUserRef.current === user.id) {
        setLoading(false);
        return;
      }

      // Set a timeout to prevent infinite loading
      timeoutId = setTimeout(() => {
        if (isMounted) {
          console.warn('Banks loading timeout - stopping loader');
          setLoading(false);
          setError('Timeout nel caricamento. Verifica la connessione.');
        }
      }, 15000);

      try {
        setLoading(true);
        setError(null);

        // Fetch banks
        const { data: banksData, error: banksError } = await supabase
          .from('banks')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true });

        if (!isMounted) return;

        if (banksError) {
          console.error('Error fetching banks:', banksError);
          setError(banksError.message);
          setBanks([]);
        } else {
          setBanks(banksData || []);
        }

        // Fetch transfers
        const { data: transfersData, error: transfersError } = await supabase
          .from('bank_transfers')
          .select(`
            *,
            from_bank:banks!bank_transfers_from_bank_id_fkey(*),
            to_bank:banks!bank_transfers_to_bank_id_fkey(*)
          `)
          .eq('user_id', user.id)
          .order('date', { ascending: false });

        if (!isMounted) return;

        if (transfersError) {
          console.error('Error fetching transfers:', transfersError);
          setTransfers([]);
        } else {
          setTransfers(transfersData || []);
        }

        loadedUserRef.current = user.id;
      } catch (err) {
        if (isMounted) {
          console.error('Error loading data:', err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
          setBanks([]);
          setTransfers([]);
        }
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [user?.id]);

  // Create a new bank
  const createBank = async (data: CreateBankData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: insertError } = await supabase
        .from('banks')
        .insert({
          user_id: user.id,
          name: data.name,
          iban: data.iban || null,
          balance: data.balance,
          icon: data.icon,
          min_balance_alert: data.min_balance_alert || null,
        });

      if (insertError) throw insertError;

      await refreshBanks();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nella creazione' };
    }
  };

  // Update a bank
  const updateBank = async (id: string, data: UpdateBankData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: updateError } = await supabase
        .from('banks')
        .update(data)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      await refreshBanks();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'aggiornamento' };
    }
  };

  // Delete a bank
  const deleteBank = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    try {
      const { error: deleteError } = await supabase
        .from('banks')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      await refreshBanks();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nell\'eliminazione' };
    }
  };

  // Archive/Unarchive a bank
  const toggleArchiveBank = async (id: string, archived: boolean): Promise<{ success: boolean; error?: string }> => {
    return updateBank(id, { is_archived: archived });
  };

  // Create a transfer between banks
  const createTransfer = async (data: CreateTransferData): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Utente non autenticato' };

    // Find the banks
    const fromBank = banks.find(b => b.id === data.from_bank_id);
    const toBank = banks.find(b => b.id === data.to_bank_id);

    if (!fromBank || !toBank) {
      return { success: false, error: 'Banca non trovata' };
    }

    // Check sufficient balance
    if (fromBank.balance < data.amount) {
      return { success: false, error: 'Saldo insufficiente' };
    }

    try {
      // Start a transaction-like operation
      // 1. Create the transfer record
      const { error: transferError } = await supabase
        .from('bank_transfers')
        .insert({
          user_id: user.id,
          from_bank_id: data.from_bank_id,
          to_bank_id: data.to_bank_id,
          amount: data.amount,
          date: data.date,
          reason: data.reason || null,
        });

      if (transferError) throw transferError;

      // 2. Update source bank balance
      const { error: fromError } = await supabase
        .from('banks')
        .update({ balance: fromBank.balance - data.amount })
        .eq('id', data.from_bank_id);

      if (fromError) throw fromError;

      // 3. Update destination bank balance
      const { error: toError } = await supabase
        .from('banks')
        .update({ balance: toBank.balance + data.amount })
        .eq('id', data.to_bank_id);

      if (toError) throw toError;

      await refreshBanks();
      await refreshTransfers();
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Errore nel trasferimento' };
    }
  };

  // Calculate total balance
  const totalBalance = banks
    .filter(b => !b.is_archived)
    .reduce((sum, bank) => sum + bank.balance, 0);

  // Get active banks (not archived)
  const activeBanks = banks.filter(b => !b.is_archived);

  // Get archived banks
  const archivedBanks = banks.filter(b => b.is_archived);

  // Check for low balance alerts
  const lowBalanceAlerts = banks.filter(
    b => !b.is_archived && b.min_balance_alert !== null && b.balance < b.min_balance_alert
  );

  // Reload function for retry after error
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    loadedUserRef.current = null;

    try {
      await Promise.all([refreshBanks(), refreshTransfers()]);
      loadedUserRef.current = user.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [user, refreshBanks, refreshTransfers]);

  return {
    banks,
    activeBanks,
    archivedBanks,
    transfers,
    loading,
    error,
    totalBalance,
    lowBalanceAlerts,
    createBank,
    updateBank,
    deleteBank,
    toggleArchiveBank,
    createTransfer,
    refreshBanks,
    refreshTransfers,
    reload,
  };
};

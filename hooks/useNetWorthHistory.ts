import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface NetWorthEntry {
  id: string;
  user_id: string;
  date: string;
  total_banks: number;
  total_other_assets: number;
  total_loans_remaining: number;
  total_value: number;
  created_at: string;
}

export function useNetWorthHistory() {
  const { user } = useAuth();
  const [history, setHistory] = useState<NetWorthEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const lastSavedValue = useRef<number | null>(null);

  // Fetch history
  const fetchHistory = useCallback(async () => {
    if (!user?.id) {
      setHistory([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('net_worth_history')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: true });

      if (error) throw error;

      setHistory(data || []);

      // Update lastSavedValue with today's value if exists
      const today = new Date().toISOString().split('T')[0];
      const todayEntry = data?.find(entry => entry.date === today);
      if (todayEntry) {
        lastSavedValue.current = todayEntry.total_value;
      }
    } catch (error) {
      console.error('Error fetching net worth history:', error);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Helper function to format date as YYYY-MM-DD without timezone issues
  const formatDate = (date: Date): string => {
    const y = date.getFullYear().toString();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Save or update today's net worth
  const saveNetWorth = useCallback(async (value: number) => {
    if (!user?.id) return;

    // Don't save if value hasn't changed
    if (lastSavedValue.current === value) return;

    const today = formatDate(new Date());
    const userId = user.id;

    try {
      // Check if entry exists for today
      const { data: existing } = await supabase
        .from('net_worth_history')
        .select('id')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      let data;
      let error;

      if (existing) {
        // Update existing entry
        const result = await supabase
          .from('net_worth_history')
          .update({
            total_value: value,
          })
          .eq('user_id', userId)
          .eq('date', today)
          .select()
          .single();
        data = result.data;
        error = result.error;
      } else {
        // Insert new entry
        const result = await supabase
          .from('net_worth_history')
          .insert({
            user_id: userId,
            date: today,
            total_value: value,
          })
          .select()
          .single();
        data = result.data;
        error = result.error;
      }

      if (error) throw error;

      lastSavedValue.current = value;

      // Update local state
      setHistory(prev => {
        const existingIndex = prev.findIndex(entry => entry.date === today);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = data;
          return updated;
        } else {
          return [...prev, data].sort((a, b) => a.date.localeCompare(b.date));
        }
      });
    } catch (error) {
      console.error('Error saving net worth:', error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return {
    history,
    loading,
    saveNetWorth,
    refetch: fetchHistory,
  };
}

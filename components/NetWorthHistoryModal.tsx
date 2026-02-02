import React, { useState, useMemo, useEffect } from 'react';
import { X, Plus, Trash2, History, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { NetWorthEntry } from '../hooks/useNetWorthHistory';

interface NetWorthHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: NetWorthEntry[];
  onHistoryUpdated: () => void;
}

export const NetWorthHistoryModal: React.FC<NetWorthHistoryModalProps> = ({
  isOpen,
  onClose,
  history,
  onHistoryUpdated,
}) => {
  const { user } = useAuth();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Default to previous month (current year if we're past January, otherwise December of last year)
  const [selectedYear, setSelectedYear] = useState<number>(
    currentMonth > 0 ? currentYear : currentYear - 1
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(
    currentMonth > 0 ? currentMonth - 1 : 11
  );
  const [value, setValue] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const months = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
  ];

  // Generate available years (2020 to current year)
  const availableYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years: number[] = [];
    for (let year = currentYear; year >= 2020; year--) {
      years.push(year);
    }
    return years;
  }, []);

  // Generate available months based on selected year
  const availableMonths = useMemo(() => {
    const cYear = new Date().getFullYear();
    const cMonth = new Date().getMonth();

    // If selected year is before current year, all months are available
    if (selectedYear < cYear) {
      return months.map((name, index) => ({ name, index }));
    }

    // If current year, only show months before current month
    return months
      .map((name, index) => ({ name, index }))
      .filter(m => m.index < cMonth);
  }, [selectedYear]);

  // Reset selected month when year changes if current selection is not available
  useEffect(() => {
    if (availableMonths.length > 0) {
      const isCurrentMonthAvailable = availableMonths.some(m => m.index === selectedMonth);
      if (!isCurrentMonthAvailable) {
        // Set to the last available month
        setSelectedMonth(availableMonths[availableMonths.length - 1].index);
      }
    }
  }, [selectedYear, availableMonths]);

  // Get existing monthly data grouped by year-month
  const existingMonthlyData = useMemo(() => {
    const grouped: Record<string, number> = {};

    history.forEach(entry => {
      const date = new Date(entry.date);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      // Take the last value of the month (assuming all days have same value for historical data)
      grouped[key] = entry.total_value;
    });

    return grouped;
  }, [history]);

  // Check if selected month already has data
  const selectedMonthKey = `${selectedYear}-${selectedMonth}`;
  const existingValue = existingMonthlyData[selectedMonthKey];

  // Helper function to format date as YYYY-MM-DD without timezone issues
  const formatDate = (year: number, month: number, day: number): string => {
    const y = year.toString();
    const m = (month + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const handleSave = async () => {
    if (!user || !value) return;

    const numValue = parseFloat(value.replace(',', '.'));
    if (isNaN(numValue)) return;

    // Show confirmation alert
    const monthName = months[selectedMonth];
    const hasExisting = existingValue !== undefined;

    const confirmMessage = hasExisting
      ? `Stai per sovrascrivere i dati di ${monthName} ${selectedYear}.\n\nIl valore attuale (€${existingValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })}) verrà sostituito con €${numValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })} per tutti i giorni del mese.\n\nVuoi continuare?`
      : `Stai per inserire il valore €${numValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })} per tutti i giorni di ${monthName} ${selectedYear}.\n\nQuesta operazione creerà un record per ogni giorno del mese.\n\nVuoi continuare?`;

    if (!window.confirm(confirmMessage)) {
      return;
    }

    setSaving(true);

    try {
      // First, delete existing entries for this month
      const startDate = formatDate(selectedYear, selectedMonth, 1);
      const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
      const endDate = formatDate(selectedYear, selectedMonth, daysInMonth);

      await supabase
        .from('net_worth_history')
        .delete()
        .eq('user_id', user.id)
        .gte('date', startDate)
        .lte('date', endDate);

      // Create entries for all days in the selected month
      const entries = [];

      for (let day = 1; day <= daysInMonth; day++) {
        entries.push({
          user_id: user.id,
          date: formatDate(selectedYear, selectedMonth, day),
          total_value: numValue,
        });
      }

      // Insert all entries for the month
      const { error } = await supabase
        .from('net_worth_history')
        .insert(entries);

      if (error) throw error;

      setValue('');
      onHistoryUpdated();
    } catch (error) {
      console.error('Error saving net worth history:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMonth = async (year: number, month: number) => {
    if (!user) return;

    const key = `${year}-${month}`;
    setDeleting(key);

    try {
      // Get date range for the month
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const startDate = formatDate(year, month, 1);
      const endDate = formatDate(year, month, daysInMonth);

      const { error } = await supabase
        .from('net_worth_history')
        .delete()
        .eq('user_id', user.id)
        .gte('date', startDate)
        .lte('date', endDate);

      if (error) throw error;

      onHistoryUpdated();
    } catch (error) {
      console.error('Error deleting net worth history:', error);
    } finally {
      setDeleting(null);
    }
  };

  // Get list of months with data for display
  const monthsWithData = useMemo(() => {
    const result: { year: number; month: number; value: number }[] = [];

    (Object.entries(existingMonthlyData) as [string, number][]).forEach(([key, val]) => {
      const [year, month] = key.split('-').map(Number);
      // Only show historical data (not current month)
      const now = new Date();
      if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth())) {
        result.push({ year, month, value: val });
      }
    });

    return result.sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return b.month - a.month;
    });
  }, [existingMonthlyData]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-900 rounded-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <History className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-white">Storico Patrimonio</h2>
            </div>
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          <p className="text-zinc-500 text-sm mt-2">
            Inserisci i valori del patrimonio per i mesi passati
          </p>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* Add new entry */}
          <div className="bg-zinc-800/50 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-semibold text-white mb-4">Aggiungi valore mensile</h3>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Anno</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                >
                  {availableYears.map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Mese</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                >
                  {availableMonths.map(({ name, index }) => (
                    <option key={index} value={index}>{name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-3">
              <label className="block text-xs text-zinc-500 mb-1">
                Valore patrimonio (€)
                {existingValue !== undefined && (
                  <span className="text-amber-400 ml-2">
                    (attuale: €{existingValue.toLocaleString('it-IT', { minimumFractionDigits: 2 })})
                  </span>
                )}
              </label>
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Es: 5000.00"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving || !value}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-zinc-700 disabled:cursor-not-allowed text-black font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {existingValue !== undefined ? 'Aggiorna mese' : 'Aggiungi mese'}
            </button>
          </div>

          {/* Existing entries */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Valori inseriti</h3>

            {monthsWithData.length === 0 ? (
              <p className="text-zinc-500 text-sm text-center py-4">
                Nessun dato storico inserito
              </p>
            ) : (
              <div className="space-y-2">
                {monthsWithData.map(({ year, month, value: val }) => (
                  <div
                    key={`${year}-${month}`}
                    className="flex items-center justify-between bg-zinc-800/50 rounded-lg px-4 py-3"
                  >
                    <div>
                      <span className="text-white font-medium">
                        {months[month]} {year}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-emerald-400 font-semibold">
                        €{val.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                      </span>
                      <button
                        onClick={() => handleDeleteMonth(year, month)}
                        disabled={deleting === `${year}-${month}`}
                        className="text-zinc-500 hover:text-red-400 transition-colors"
                      >
                        {deleting === `${year}-${month}` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800">
          <button
            onClick={onClose}
            className="w-full bg-zinc-800 hover:bg-zinc-700 text-white py-2 px-4 rounded-lg transition-colors"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};

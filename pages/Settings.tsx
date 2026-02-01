import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Shield,
  Clock,
  AlertTriangle,
  Check,
  X,
  Loader2,
  Settings as SettingsIcon,
  Link2,
  ExternalLink,
  HelpCircle,
  Trash2,
  Database,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { AvatarUpload } from '../components/settings/AvatarUpload';
import { ChangePasswordModal } from '../components/settings/ChangePasswordModal';
import { DeleteAccountModal } from '../components/settings/DeleteAccountModal';
import { getGoogleSheetUrl, setGoogleSheetUrl, clearPriceCache } from '../lib/priceService';

const TIMEOUT_OPTIONS = [
  { value: 5, label: '5 minuti' },
  { value: 10, label: '10 minuti' },
  { value: 15, label: '15 minuti' },
  { value: 20, label: '20 minuti' },
  { value: 30, label: '30 minuti' },
  { value: 60, label: '1 ora' },
];

export const Settings: React.FC = () => {
  const { user, profile, updateProfile, updatePassword, deleteAccount, uploadAvatar, deleteAvatar, resetPassword } = useAuth();

  // State
  const [isEditingName, setIsEditingName] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [savingName, setSavingName] = useState(false);
  const [savingTimeout, setSavingTimeout] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Google Sheet state
  const [sheetUrl, setSheetUrl] = useState('');
  const [isEditingSheet, setIsEditingSheet] = useState(false);
  const [sheetSaved, setSheetSaved] = useState(false);

  // Data deletion state
  const [deletingData, setDeletingData] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  // Load Google Sheet URL on mount
  useEffect(() => {
    const savedUrl = getGoogleSheetUrl();
    console.log('[Settings] URL caricato da localStorage:', savedUrl || '(vuoto)');
    setSheetUrl(savedUrl);
  }, []);

  // Handlers
  const handleSaveName = async () => {
    if (!fullName.trim()) return;

    setSavingName(true);
    const result = await updateProfile({ full_name: fullName.trim() });
    setSavingName(false);

    if (!result.error) {
      setIsEditingName(false);
    }
  };

  const handleCancelEditName = () => {
    setFullName(profile?.full_name || '');
    setIsEditingName(false);
  };

  const handleTimeoutChange = async (value: number) => {
    setSavingTimeout(true);
    await updateProfile({ inactivity_timeout: value });
    setSavingTimeout(false);
  };

  const handleSaveSheetUrl = () => {
    const urlToSave = sheetUrl.trim();
    console.log('[Settings] Salvataggio URL:', urlToSave);
    setGoogleSheetUrl(urlToSave);
    clearPriceCache();
    // Verify it was saved
    const verified = getGoogleSheetUrl();
    console.log('[Settings] URL verificato dopo salvataggio:', verified);
    if (verified !== urlToSave) {
      console.error('[Settings] ERRORE: URL non salvato correttamente!');
    }
    setIsEditingSheet(false);
    setSheetSaved(true);
    setTimeout(() => setSheetSaved(false), 3000);
  };

  const handleCancelSheetEdit = () => {
    setSheetUrl(getGoogleSheetUrl());
    setIsEditingSheet(false);
  };

  // Data deletion handlers
  const deleteAllData = async (type: string) => {
    if (!user) return;

    setDeletingData(type);
    setDeleteConfirm(null);

    try {
      switch (type) {
        case 'incomes':
          // Delete all incomes for the user
          const { error: incomesError } = await supabase
            .from('incomes')
            .delete()
            .eq('user_id', user.id);
          if (incomesError) throw incomesError;
          break;

        case 'expenses':
          // Delete all expenses for the user
          const { error: expensesError } = await supabase
            .from('expenses')
            .delete()
            .eq('user_id', user.id);
          if (expensesError) throw expensesError;
          break;

        case 'banks':
          // First delete bank transfers
          await supabase
            .from('bank_transfers')
            .delete()
            .eq('user_id', user.id);
          // Then delete banks
          const { error: banksError } = await supabase
            .from('banks')
            .delete()
            .eq('user_id', user.id);
          if (banksError) throw banksError;
          break;

        case 'investments':
          // Get all investments first
          const { data: investments } = await supabase
            .from('investments')
            .select('id')
            .eq('user_id', user.id);

          if (investments && investments.length > 0) {
            const investmentIds = investments.map(i => i.id);

            // Delete dividends (and their linked incomes)
            const { data: dividends } = await supabase
              .from('investment_dividends')
              .select('income_id')
              .in('investment_id', investmentIds);

            if (dividends) {
              const incomeIds = dividends.filter(d => d.income_id).map(d => d.income_id);
              if (incomeIds.length > 0) {
                await supabase.from('incomes').delete().in('id', incomeIds);
              }
            }

            await supabase.from('investment_dividends').delete().in('investment_id', investmentIds);
            await supabase.from('investment_price_updates').delete().in('investment_id', investmentIds);
            await supabase.from('investment_transactions').delete().in('investment_id', investmentIds);
          }

          const { error: investmentsError } = await supabase
            .from('investments')
            .delete()
            .eq('user_id', user.id);
          if (investmentsError) throw investmentsError;
          break;

        case 'loans':
          // Get all loans first
          const { data: loans } = await supabase
            .from('loans')
            .select('id')
            .eq('user_id', user.id);

          if (loans && loans.length > 0) {
            const loanIds = loans.map(l => l.id);
            await supabase.from('loan_payments').delete().in('loan_id', loanIds);
          }

          const { error: loansError } = await supabase
            .from('loans')
            .delete()
            .eq('user_id', user.id);
          if (loansError) throw loansError;
          break;

        case 'other_assets':
          const { error: assetsError } = await supabase
            .from('other_assets')
            .delete()
            .eq('user_id', user.id);
          if (assetsError) throw assetsError;
          break;
      }

      setDeleteSuccess(type);
      setTimeout(() => setDeleteSuccess(null), 3000);
    } catch (err) {
      console.error(`Error deleting ${type}:`, err);
    } finally {
      setDeletingData(null);
    }
  };

  const dataDeleteOptions = [
    { key: 'incomes', label: 'Entrate', icon: '💰', description: 'Tutte le entrate registrate' },
    { key: 'expenses', label: 'Uscite', icon: '💸', description: 'Tutte le uscite registrate' },
    { key: 'banks', label: 'Banche', icon: '🏦', description: 'Banche e trasferimenti' },
    { key: 'investments', label: 'Investimenti', icon: '📈', description: 'Investimenti, transazioni e dividendi' },
    { key: 'loans', label: 'Prestiti', icon: '💳', description: 'Prestiti e pagamenti' },
    { key: 'other_assets', label: 'Altre Attività', icon: '🏠', description: 'Tutte le altre attività' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">Impostazioni</h1>
        <p className="text-gray-400 text-xs sm:text-sm mt-1">Gestisci il tuo account e le preferenze</p>
      </div>

      {/* Profile Section */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <User className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
          </div>
          <h2 className="text-base sm:text-lg font-medium text-white">Profilo</h2>
        </div>

        <div className="flex flex-col md:flex-row gap-4 sm:gap-6">
          {/* Avatar */}
          <div className="flex-shrink-0">
            <AvatarUpload
              currentAvatarUrl={profile?.avatar_url || null}
              fullName={profile?.full_name || null}
              onUpload={uploadAvatar}
              onDelete={deleteAvatar}
            />
          </div>

          {/* Profile Info */}
          <div className="flex-1 space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Nome Completo
              </label>
              {isEditingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="flex-1 px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') handleCancelEditName();
                    }}
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={savingName || !fullName.trim()}
                    className="p-2 text-emerald-400 hover:text-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Salva"
                  >
                    {savingName ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Check className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    onClick={handleCancelEditName}
                    className="p-2 text-gray-400 hover:text-white"
                    title="Annulla"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingName(true)}
                  className="w-full text-left px-3 py-2 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white hover:border-emerald-500 transition-colors"
                >
                  {profile?.full_name || 'Aggiungi nome'}
                </button>
              )}
            </div>

            {/* Email (read-only) */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Email
              </label>
              <div className="flex items-center gap-2 px-3 py-2 bg-[#0a0a0a] border border-gray-800 rounded-lg">
                <Mail className="w-4 h-4 text-gray-500" />
                <span className="text-gray-400">{user?.email || '-'}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                L'email non puo essere modificata
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Preferences Section */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-800 rounded-lg flex items-center justify-center">
            <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
          </div>
          <h2 className="text-base sm:text-lg font-medium text-white">Preferenze</h2>
        </div>

        <div className="space-y-4">
          {/* Inactivity Timeout */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[#1a1a1a] rounded-lg">
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 flex-shrink-0" />
              <div>
                <p className="text-sm sm:text-base text-white font-medium">Timeout Inattivita</p>
                <p className="text-[10px] sm:text-xs text-gray-500">
                  Disconnessione automatica dopo inattivita
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 ml-7 sm:ml-0">
              {savingTimeout && <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />}
              <select
                value={profile?.inactivity_timeout || 20}
                onChange={(e) => handleTimeoutChange(Number(e.target.value))}
                disabled={savingTimeout}
                className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50"
              >
                {TIMEOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Integrations Section */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
            <Link2 className="w-5 h-5 text-blue-500" />
          </div>
          <h2 className="text-lg font-medium text-white">Integrazioni</h2>
        </div>

        <div className="space-y-4">
          {/* Google Sheet per Prezzi */}
          <div className="p-4 bg-[#1a1a1a] rounded-lg">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-white font-medium">Google Fogli - Prezzi Investimenti</p>
                <p className="text-xs text-gray-500 mt-1">
                  Sincronizza automaticamente i prezzi dei tuoi investimenti da un foglio Google
                </p>
              </div>
              <a
                href="https://docs.google.com/spreadsheets"
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-gray-400 hover:text-white transition-colors"
                title="Apri Google Fogli"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            {/* Istruzioni */}
            <div className="mb-4 p-3 bg-[#0a0a0a] rounded-lg border border-gray-800">
              <div className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-gray-400 space-y-1">
                  <p><strong className="text-gray-300">Struttura del foglio:</strong></p>
                  <ul className="list-disc list-inside space-y-0.5 ml-1 mb-2">
                    <li><strong>Colonna A</strong> (dalla riga 2): Ticker dell'asset</li>
                    <li><strong>Colonna E</strong> (dalla riga 2): Prezzo in EUR</li>
                  </ul>
                  <p><strong className="text-gray-300">Come configurare:</strong></p>
                  <ol className="list-decimal list-inside space-y-0.5 ml-1">
                    <li>Usa <code className="text-blue-400">=GOOGLEFINANCE("TICKER","price")</code> nella colonna E per i prezzi automatici</li>
                    <li>Vai su <strong>File &gt; Condividi &gt; Pubblica sul web</strong> e seleziona <strong>CSV</strong></li>
                    <li>Copia l'URL pubblicato e incollalo qui sotto</li>
                  </ol>
                  <p className="mt-2 text-emerald-400/80">
                    Premi il pulsante "Sincronizza" nella pagina Investimenti per aggiornare i prezzi.
                  </p>
                </div>
              </div>
            </div>

            {/* Input URL */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                URL del Foglio Pubblicato (CSV)
              </label>
              {isEditingSheet ? (
                <div className="flex flex-col gap-2">
                  <input
                    type="url"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                    className="w-full px-3 py-2 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleCancelSheetEdit}
                      className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
                    >
                      Annulla
                    </button>
                    <button
                      onClick={handleSaveSheetUrl}
                      className="px-3 py-1.5 text-sm bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
                    >
                      Salva
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingSheet(true)}
                  className="w-full text-left px-3 py-2 bg-[#0a0a0a] border border-gray-700 rounded-lg text-sm hover:border-emerald-500 transition-colors"
                >
                  {sheetUrl ? (
                    <span className="text-emerald-400 truncate block">{sheetUrl}</span>
                  ) : (
                    <span className="text-gray-500">Clicca per aggiungere l'URL del foglio</span>
                  )}
                </button>
              )}
              {sheetSaved && (
                <p className="text-xs text-emerald-400 mt-2 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  URL salvato correttamente
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Security Section */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center">
            <Shield className="w-5 h-5 text-gray-400" />
          </div>
          <h2 className="text-lg font-medium text-white">Sicurezza</h2>
        </div>

        <button
          onClick={() => setShowPasswordModal(true)}
          className="w-full flex items-center justify-between p-3 bg-[#1a1a1a] rounded-lg hover:bg-zinc-800 transition-colors"
        >
          <div className="text-left">
            <p className="text-white font-medium">Cambia Password</p>
            <p className="text-xs text-gray-500">Aggiorna la tua password di accesso</p>
          </div>
          <div className="text-gray-400">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </button>
      </div>

      {/* Data Management Section */}
      <div className="bg-[#111] border border-amber-500/30 rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-amber-500/20 rounded-lg flex items-center justify-center">
            <Database className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-medium text-amber-400">Gestione Dati</h2>
            <p className="text-[10px] sm:text-xs text-gray-500">Cancella categorie specifiche di dati</p>
          </div>
        </div>

        <div className="space-y-2">
          {dataDeleteOptions.map((option) => (
            <div key={option.key} className="flex items-center justify-between p-2.5 sm:p-3 bg-[#1a1a1a] rounded-lg">
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <span className="text-lg sm:text-xl flex-shrink-0">{option.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base text-white font-medium truncate">{option.label}</p>
                  <p className="text-[10px] sm:text-xs text-gray-500 truncate">{option.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 ml-2">
                {deleteSuccess === option.key && (
                  <span className="text-emerald-400 text-[10px] sm:text-xs flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span className="hidden sm:inline">Cancellato</span>
                  </span>
                )}

                {deleteConfirm === option.key ? (
                  <div className="flex items-center gap-1 sm:gap-2">
                    <span className="text-[10px] sm:text-xs text-amber-400 hidden sm:inline">Confermi?</span>
                    <button
                      onClick={() => deleteAllData(option.key)}
                      disabled={deletingData !== null}
                      className="px-2 py-1 text-[10px] sm:text-xs bg-red-500 text-white rounded hover:bg-red-400 transition-colors disabled:opacity-50"
                    >
                      {deletingData === option.key ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        'Si'
                      )}
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(null)}
                      disabled={deletingData !== null}
                      className="px-2 py-1 text-[10px] sm:text-xs bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors disabled:opacity-50"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleteConfirm(option.key)}
                    disabled={deletingData !== null}
                    className="p-1.5 sm:p-2 text-gray-400 hover:text-red-400 transition-colors disabled:opacity-50"
                    title={`Cancella tutte le ${option.label.toLowerCase()}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-[10px] sm:text-xs text-amber-400/70 mt-3 sm:mt-4 flex items-start gap-2">
          <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
          La cancellazione dei dati e permanente e non puo essere annullata.
        </p>
      </div>

      {/* Danger Zone */}
      <div className="bg-[#111] border border-red-500/30 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <h2 className="text-lg font-medium text-red-400">Zona Pericolosa</h2>
        </div>

        <p className="text-gray-400 text-sm mb-4">
          L'eliminazione dell'account e permanente e non puo essere annullata.
          Tutti i tuoi dati verranno cancellati definitivamente.
        </p>

        <button
          onClick={() => setShowDeleteModal(true)}
          className="px-4 py-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors"
        >
          Elimina Account
        </button>
      </div>

      {/* Modals */}
      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSubmit={updatePassword}
        onForgotPassword={() => resetPassword(user?.email || '')}
        userEmail={user?.email || ''}
      />

      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={deleteAccount}
      />
    </div>
  );
};

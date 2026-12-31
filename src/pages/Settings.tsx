import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  AlertTriangle,
  Check,
  X,
  Loader2,
  Link2,
  ExternalLink,
  HelpCircle,
  Trash2,
  Database,
  HardDrive,
  Download,
  Upload,
  FolderOpen,
} from 'lucide-react';
import { useProfile } from '../contexts/ProfileContext';
import { AvatarUpload } from '../components/settings/AvatarUpload';
import { ResetDataModal } from '../components/settings/ResetDataModal';
import { api, errorMessage } from '../lib/api';
import { getGoogleSheetUrl } from '../lib/priceService';
import { saveSettings } from '../lib/settings';
import { askConfirm } from '../lib/dialog';
import { restartApp } from '../lib/restart';
import type { AppInfo, ClearableData } from '../types/app';

export const Settings: React.FC = () => {
  const { fullName: savedName, avatar, updateProfile, uploadAvatar } = useProfile();

  // Profilo
  const [isEditingName, setIsEditingName] = useState(false);
  const [fullName, setFullName] = useState(savedName ?? '');
  const [savingName, setSavingName] = useState(false);

  // Foglio prezzi
  const [sheetUrl, setSheetUrl] = useState(getGoogleSheetUrl);
  const [isEditingSheet, setIsEditingSheet] = useState(false);
  const [sheetSaved, setSheetSaved] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Archivio e backup
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const restoreInput = useRef<HTMLInputElement>(null);

  // Cancellazione dati
  const [showResetModal, setShowResetModal] = useState(false);
  const [deletingData, setDeletingData] = useState<ClearableData | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<ClearableData | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<ClearableData | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    api.system.info().then(setInfo).catch(console.error);
  }, []);

  const handleSaveName = async () => {
    if (!fullName.trim()) return;

    setSavingName(true);
    const result = await updateProfile({ fullName: fullName.trim() });
    setSavingName(false);

    if (!result.error) {
      setIsEditingName(false);
    }
  };

  const handleCancelEditName = () => {
    setFullName(savedName ?? '');
    setIsEditingName(false);
  };

  const handleSaveSheetUrl = async () => {
    const url = sheetUrl.trim();
    if (url && !url.startsWith('https://')) {
      setSheetError('L\'indirizzo deve iniziare con https://');
      return;
    }
    try {
      await saveSettings({ priceSheetUrl: url || null });
    } catch (err) {
      setSheetError(errorMessage(err));
      return;
    }
    setSheetError(null);
    setIsEditingSheet(false);
    setSheetSaved(true);
    setTimeout(() => setSheetSaved(false), 3000);
  };

  const handleCancelSheetEdit = () => {
    setSheetUrl(getGoogleSheetUrl());
    setSheetError(null);
    setIsEditingSheet(false);
  };

  const runBackupAction = async (action: () => Promise<string | null>) => {
    setBackupBusy(true);
    setBackupMessage(null);
    try {
      const text = await action();
      if (text) setBackupMessage({ ok: true, text });
    } catch (err) {
      setBackupMessage({ ok: false, text: errorMessage(err) });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleExport = () => runBackupAction(async () => {
    const path = await api.system.exportBackup();
    return `Backup salvato in ${path}. Copialo su un altro disco o una chiavetta.`;
  });

  const handleRestore = (file: File) => runBackupAction(async () => {
    if (!(await askConfirm('I dati attuali verranno sostituiti con quelli del backup.\n\nUna copia di quelli attuali resterà nella cartella dei backup. Continuare?'))) {
      return null;
    }
    await api.system.restoreBackup(new Uint8Array(await file.arrayBuffer()));
    await restartApp();
    return null;
  });

  const handleReset = async () => {
    try {
      await api.data.clear('all');
      await restartApp();
      return { error: null };
    } catch (err) {
      return { error: new Error(errorMessage(err)) };
    }
  };

  const deleteAllData = async (type: ClearableData) => {
    setDeletingData(type);
    setDeleteConfirm(null);
    setDeleteError(null);

    try {
      await api.data.clear(type);
      setDeleteSuccess(type);
      setTimeout(() => setDeleteSuccess(null), 3000);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeletingData(null);
    }
  };

  const dataDeleteOptions: { key: ClearableData; label: string; icon: string; description: string }[] = [
    { key: 'incomes', label: 'Entrate', icon: '💰', description: 'Tutte le entrate registrate' },
    { key: 'expenses', label: 'Uscite', icon: '💸', description: 'Tutte le uscite registrate' },
    { key: 'banks', label: 'Banche', icon: '🏦', description: 'Banche e trasferimenti; i movimenti restano senza banca' },
    { key: 'investments', label: 'Investimenti', icon: '📈', description: 'Investimenti, transazioni e dividendi' },
    { key: 'loans', label: 'Prestiti', icon: '💳', description: 'Prestiti e pagamenti' },
    { key: 'other_assets', label: 'Altre Attività', icon: '🏠', description: 'Tutte le altre attività' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">Impostazioni</h1>
        <p className="text-gray-400 text-xs sm:text-sm mt-1">Gestisci il profilo, i backup e i tuoi dati</p>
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
              currentAvatarUrl={avatar}
              fullName={savedName}
              onUpload={uploadAvatar}
              onDelete={() => updateProfile({ avatar: null })}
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
                  {savedName || 'Aggiungi nome'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Archivio e backup */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <HardDrive className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-medium text-white">Archivio e Backup</h2>
            <p className="text-[10px] sm:text-xs text-gray-500">
              I dati sono salvati solo su questo computer. Ogni giorno viene creata una copia automatica.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { label: 'Esporta backup', icon: Download, onClick: handleExport },
            { label: 'Ripristina backup', icon: Upload, onClick: () => restoreInput.current?.click() },
            { label: 'Apri cartella dati', icon: FolderOpen, onClick: () => runBackupAction(async () => { await api.system.openDataDir(); return null; }) },
          ].map(({ label, icon: Icon, onClick }) => (
            <button
              key={label}
              onClick={onClick}
              disabled={backupBusy}
              className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#1a1a1a] border border-gray-700 rounded-lg text-sm text-white hover:border-emerald-500 transition-colors disabled:opacity-50"
            >
              <Icon className="w-4 h-4 text-emerald-400" />
              {label}
            </button>
          ))}
        </div>

        <input
          ref={restoreInput}
          type="file"
          accept=".db"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void handleRestore(file);
          }}
        />

        {backupMessage && (
          <p className={`text-xs mt-3 break-all ${backupMessage.ok ? 'text-emerald-400' : 'text-red-400'}`}>
            {backupMessage.text}
          </p>
        )}
        {info && (
          <p className="text-xs text-gray-500 mt-3 break-all">
            Versione {info.version} · {info.dbPath}
          </p>
        )}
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
                  Facoltativo: legge i prezzi dei tuoi investimenti da un foglio Google. È l'unica funzione che contatta un altro sito.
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
              {sheetError && <p className="text-xs text-red-400 mt-2">{sheetError}</p>}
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

        {deleteError && <p className="text-xs text-red-400 mt-3">{deleteError}</p>}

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
          Cancella tutti i dati e le impostazioni e riporta l'app allo stato iniziale.
          I backup già creati restano nella cartella dati.
        </p>

        <button
          onClick={() => setShowResetModal(true)}
          className="px-4 py-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors"
        >
          Azzera tutto
        </button>
      </div>

      {/* Modals */}
      <ResetDataModal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={handleReset}
      />
    </div>
  );
};

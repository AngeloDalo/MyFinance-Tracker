import React, { useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AvatarUpload } from '../components/settings/AvatarUpload';
import { ChangePasswordModal } from '../components/settings/ChangePasswordModal';
import { DeleteAccountModal } from '../components/settings/DeleteAccountModal';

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

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Impostazioni</h1>
        <p className="text-gray-400 text-sm mt-1">Gestisci il tuo account e le preferenze</p>
      </div>

      {/* Profile Section */}
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <User className="w-5 h-5 text-emerald-500" />
          </div>
          <h2 className="text-lg font-medium text-white">Profilo</h2>
        </div>

        <div className="flex flex-col md:flex-row gap-6">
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
      <div className="bg-[#111] border border-gray-800 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center">
            <SettingsIcon className="w-5 h-5 text-gray-400" />
          </div>
          <h2 className="text-lg font-medium text-white">Preferenze</h2>
        </div>

        <div className="space-y-4">
          {/* Inactivity Timeout */}
          <div className="flex items-center justify-between p-3 bg-[#1a1a1a] rounded-lg">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-white font-medium">Timeout Inattivita</p>
                <p className="text-xs text-gray-500">
                  Disconnessione automatica dopo inattivita
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {savingTimeout && <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />}
              <select
                value={profile?.inactivity_timeout || 20}
                onChange={(e) => handleTimeoutChange(Number(e.target.value))}
                disabled={savingTimeout}
                className="px-3 py-1.5 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50"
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

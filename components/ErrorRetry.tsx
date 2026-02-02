import React from 'react';
import { AlertCircle, RefreshCw, WifiOff } from 'lucide-react';

interface ErrorRetryProps {
  error: string;
  onRetry: () => void;
  isLoading?: boolean;
}

export const ErrorRetry: React.FC<ErrorRetryProps> = ({ error, onRetry, isLoading }) => {
  const isConnectionError = error.toLowerCase().includes('timeout') ||
    error.toLowerCase().includes('network') ||
    error.toLowerCase().includes('connessione') ||
    error.toLowerCase().includes('fetch');

  return (
    <div className="flex flex-col items-center justify-center min-h-[40vh] p-6">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 max-w-md w-full text-center">
        {isConnectionError ? (
          <WifiOff className="w-12 h-12 text-amber-500 mx-auto mb-4" />
        ) : (
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        )}

        <h3 className="text-lg font-semibold text-white mb-2">
          {isConnectionError ? 'Problema di connessione' : 'Errore di caricamento'}
        </h3>

        <p className="text-gray-400 text-sm mb-6">
          {error}
        </p>

        <button
          onClick={onRetry}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 text-white font-medium rounded-xl transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? 'Ricaricamento...' : 'Riprova'}
        </button>

        <p className="text-gray-500 text-xs mt-4">
          Se il problema persiste, verifica la tua connessione internet
        </p>
      </div>
    </div>
  );
};

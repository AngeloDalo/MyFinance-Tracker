import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, User } from 'lucide-react';

interface AvatarUploadProps {
  currentAvatarUrl: string | null;
  fullName: string | null;
  onUpload: (file: File) => Promise<{ url: string | null; error: Error | null }>;
  onDelete: () => Promise<{ error: Error | null }>;
}

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export const AvatarUpload: React.FC<AvatarUploadProps> = ({
  currentAvatarUrl,
  fullName,
  onUpload,
  onDelete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getInitials = () => {
    if (!fullName) return '?';
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return fullName.slice(0, 2).toUpperCase();
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Formato non supportato. Usa JPG, PNG, GIF o WebP.');
      return;
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      setError('File troppo grande. Dimensione massima: 2MB.');
      return;
    }

    setUploading(true);
    const result = await onUpload(file);
    setUploading(false);

    if (result.error) {
      // Show the actual error for debugging
      console.error('Avatar upload error:', result.error);
      setError(result.error.message || 'Errore durante il caricamento');
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    if (!currentAvatarUrl) return;

    setError(null);
    setDeleting(true);
    const result = await onDelete();
    setDeleting(false);

    if (result.error) {
      setError(result.error.message || 'Errore durante l\'eliminazione');
    }
  };

  const handleClick = () => {
    if (!uploading && !deleting) {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Avatar */}
      <div className="relative group">
        <button
          type="button"
          onClick={handleClick}
          disabled={uploading || deleting}
          className="relative w-24 h-24 rounded-full overflow-hidden border-2 border-gray-700 hover:border-emerald-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {currentAvatarUrl ? (
            <img
              src={currentAvatarUrl}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center">
              <span className="text-2xl font-bold text-white">{getInitials()}</span>
            </div>
          )}

          {/* Overlay */}
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            {uploading ? (
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            ) : (
              <Camera className="w-6 h-6 text-white" />
            )}
          </div>
        </button>

        {/* Delete button */}
        {currentAvatarUrl && !uploading && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="absolute -bottom-1 -right-1 w-8 h-8 bg-red-500 hover:bg-red-400 rounded-full flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
            title="Rimuovi foto"
          >
            {deleting ? (
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4 text-white" />
            )}
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_TYPES.join(',')}
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Instructions */}
      <p className="text-xs text-gray-500 text-center">
        Clicca per cambiare foto<br />
        JPG, PNG, GIF o WebP (max 2MB)
      </p>

      {/* Error */}
      {error && (
        <p className="text-xs text-red-400 text-center">{error}</p>
      )}
    </div>
  );
};

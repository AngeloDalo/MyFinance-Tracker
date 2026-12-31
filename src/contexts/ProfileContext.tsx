import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { errorMessage } from '../lib/api';
import { getSettings, saveSettings } from '../lib/settings';
import type { AppSettings } from '../types/app';

type Outcome = Promise<{ error: Error | null }>;

interface ProfileContextType {
  fullName: string | null;
  avatar: string | null;
  theme: 'dark' | 'light';
  updateProfile: (values: { [K in 'fullName' | 'avatar' | 'theme']?: AppSettings[K] | null }) => Outcome;
  uploadAvatar: (file: File) => Outcome;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfile va usato dentro ProfileProvider');
  return context;
};

const AVATAR_SIZE = 256;

/** Ritaglia al centro e rimpicciolisce: l'immagine sta nell'archivio, che viene riscritto a ogni salvataggio. */
const toAvatar = async (file: File): Promise<string> => {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Impossibile leggere l\'immagine');
  });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  canvas.getContext('2d')!.drawImage(
    image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE,
  );
  return canvas.toDataURL('image/png');
};

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState(getSettings);

  const updateProfile = useCallback<ProfileContextType['updateProfile']>(async (values) => {
    try {
      await saveSettings(values);
      setSettings(getSettings());
      return { error: null };
    } catch (error) {
      return { error: new Error(errorMessage(error)) };
    }
  }, []);

  const uploadAvatar = useCallback<ProfileContextType['uploadAvatar']>(async (file) => {
    try {
      return await updateProfile({ avatar: await toAvatar(file) });
    } catch (error) {
      return { error: new Error(errorMessage(error)) };
    }
  }, [updateProfile]);

  const value = useMemo(() => ({
    fullName: settings.fullName ?? null,
    avatar: settings.avatar ?? null,
    theme: settings.theme ?? 'dark',
    updateProfile,
    uploadAvatar,
  }), [settings, updateProfile, uploadAvatar]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

import type { AppSettings } from '../types/app';
import { api } from './api';

/** Copia in memoria delle impostazioni, caricata prima del primo render. */
let current: AppSettings = {};

export const loadSettings = async (): Promise<void> => {
  current = await api.settings.getAll();
};

export const getSettings = (): AppSettings => current;

/** `null` rimuove l'impostazione. */
export const saveSettings = async (values: { [K in keyof AppSettings]: AppSettings[K] | null }): Promise<void> => {
  await api.settings.set(values);
  await loadSettings();
};

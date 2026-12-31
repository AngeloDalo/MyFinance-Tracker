import { api, errorMessage } from './api';
import { showMessage } from './dialog';

/** Salva un CSV di esempio nella cartella dell'app e la apre. */
export const saveTemplate = async (name: string, content: string): Promise<void> => {
  try {
    await api.system.saveTemplate(name, content);
  } catch (error) {
    await showMessage(errorMessage(error));
  }
};

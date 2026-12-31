import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../lib/api';

/** Carica i dati al montaggio ed espone `reload` per riprovare dopo un errore. */
export const useLoader = (load: () => Promise<void>) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await loadRef.current();
    } catch (err) {
      console.error('Errore nel caricamento:', err);
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { loading, error, reload };
};

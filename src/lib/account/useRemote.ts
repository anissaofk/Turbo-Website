"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Lecture asynchrone liée à une clé : `data` vaut null tant que la clé
 * courante n'a pas été chargée. `reload()` relance la lecture.
 */
export function useRemote<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: boolean }>({
    key: null,
    data: null,
    error: false,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    load()
      .then((data) => alive && setState({ key, data, error: false }))
      .catch(() => alive && setState({ key, data: null, error: true }));
    return () => {
      alive = false;
    };
    // `load` change à chaque rendu : la clé et la version décident du rechargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const ready = key !== null && state.key === key;
  return {
    data: ready ? state.data : null,
    loading: key !== null && !ready,
    error: ready && state.error,
    reload,
  };
}

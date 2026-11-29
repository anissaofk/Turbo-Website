"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getDictionary,
  isLocale,
  LOCALE_COOKIE,
  type Dictionary,
  type Locale,
} from "./dictionaries";

const STORAGE_KEY = LOCALE_COOKIE;

function writeCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale};path=/;max-age=31536000;samesite=lax`;
}

/** Langue préférée : localStorage, sinon langue du navigateur, sinon `fallback`. */
function readPreferredLocale(fallback: Locale): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    /* ignore */
  }
  if (fallback === "fr") {
    const browser = navigator.language.slice(0, 2).toLowerCase();
    if (isLocale(browser)) return browser;
  }
  return fallback;
}

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dictionary;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLocale = "fr",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const start = isLocale(initialLocale) ? initialLocale : "fr";
  // Le rendu serveur et l'hydratation utilisent toujours `start`.
  const [locale, setLocaleState] = useState<Locale>(start);

  useEffect(() => {
    // Les zones <Suspense> (en-tête, résultats…) s'hydratent APRÈS cet effet.
    // Si on change la langue tout de suite, elles s'hydratent avec la nouvelle
    // langue alors que le HTML est dans la langue du serveur → erreur
    // d'hydratation. On attend donc que la page soit chargée et que le
    // navigateur soit inactif (hydratation terminée) avant de basculer.
    const preferred = readPreferredLocale(start);
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    function apply() {
      const run = () => startTransition(() => setLocaleState(preferred));
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(run, { timeout: 500 });
      } else {
        timeoutId = globalThis.setTimeout(run, 50) as unknown as number;
      }
    }

    if (preferred !== start) {
      if (document.readyState === "complete") apply();
      else window.addEventListener("load", apply, { once: true });
    }

    // Synchronise les autres onglets
    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY && isLocale(event.newValue)) {
        setLocaleState(event.newValue);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("load", apply);
      window.removeEventListener("storage", onStorage);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [start]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    writeCookie(locale);
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t: getDictionary(locale),
    }),
    [locale, setLocale],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

export function useT() {
  return useLanguage().t;
}

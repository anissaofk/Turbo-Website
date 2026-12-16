"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * État du panneau de filtres, gardé dans l'adresse de la page.
 *
 * Chaque modification met à jour un brouillon tout de suite (compteurs,
 * nombre de véhicules), puis l'adresse après un délai : immédiat pour un
 * clic, plus long pendant une saisie. Le moteur de recherche lit l'adresse,
 * comme avant ; la page n'est jamais rechargée.
 *
 * Une adresse modifiée ailleurs (pastille retirée, retour arrière…) remplace
 * le brouillon et incrémente `epoch`, qui réinitialise les champs de saisie.
 */
export function useRefineState() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const url = searchParams.toString();

  const [state, setState] = useState({
    draft: url,
    url,
    epoch: 0,
    delay: 0,
    /** Adresses envoyées par ce panneau, pour reconnaître leur retour */
    sent: [] as string[],
  });

  if (state.url !== url) {
    const ours = state.sent.includes(url);
    setState({
      ...state,
      url,
      draft: ours ? state.draft : url,
      epoch: ours ? state.epoch : state.epoch + 1,
      sent: ours ? state.sent : [],
    });
  }

  useEffect(() => {
    if (state.draft === state.url) return;
    const draft = state.draft;
    const id = window.setTimeout(() => {
      setState((s) => ({ ...s, sent: [...s.sent.slice(-9), draft] }));
      router.replace(draft ? `${pathname}?${draft}` : pathname, { scroll: false });
    }, state.delay);
    return () => window.clearTimeout(id);
  }, [state.draft, state.url, state.delay, pathname, router]);

  /** Modifie le brouillon ; `delay` en millisecondes avant la mise à jour de l'adresse */
  const update = useCallback((change: (p: URLSearchParams) => void, delay = 0) => {
    setState((s) => {
      const next = new URLSearchParams(s.draft);
      change(next);
      return { ...s, draft: next.toString(), delay };
    });
  }, [setState]);

  /** Remplace toute la recherche (réinitialisation, pastille retirée) */
  const replace = useCallback((next: URLSearchParams) => {
    setState((s) => ({ ...s, draft: next.toString(), delay: 0, epoch: s.epoch + 1 }));
  }, [setState]);

  const params = useMemo(() => new URLSearchParams(state.draft), [state.draft]);

  return { params, draft: state.draft, epoch: state.epoch, update, replace };
}

export type RefineUpdate = ReturnType<typeof useRefineState>["update"];

/* Petites opérations sur les paramètres --------------------------------- */

export function setParam(p: URLSearchParams, key: string, value: string | null | undefined) {
  if (value == null || value === "") p.delete(key);
  else p.set(key, value);
}

/** Ajoute ou retire une valeur d'un paramètre répété */
export function toggleParam(p: URLSearchParams, key: string, value: string) {
  const values = p.getAll(key);
  p.delete(key);
  const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  for (const v of next) p.append(key, v);
}

export function setAll(p: URLSearchParams, key: string, values: string[]) {
  p.delete(key);
  for (const v of values) p.append(key, v);
}

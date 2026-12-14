import { useSyncExternalStore } from "react";

/** Préférence d'affichage des résultats (grille ou liste), conservée sur l'appareil */

export type ResultsView = "grid" | "list";
const KEY = "autiva-results-view";
const EVENT = "autiva-results-view";

function read(): ResultsView {
  try {
    return window.localStorage.getItem(KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setResultsView(view: ResultsView) {
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // stockage indisponible : la préférence ne dure que le temps de la page
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useResultsView(): ResultsView {
  return useSyncExternalStore(subscribe, read, () => "grid");
}

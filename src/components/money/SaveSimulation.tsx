"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { IconCheck, IconDownload } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import {
  createSimulation,
  SIM_PATH,
  getSimulation,
  isLimitError,
  stashDraft,
  takeDraft,
  updateSimulation,
  type SimSummary,
  type SimTool,
  type Simulation,
  type SimulationDraft,
} from "@/lib/account/simulations";
import { useRemote } from "@/lib/account/useRemote";
import { useAuth } from "@/lib/auth/AuthProvider";
import { currentPath, rememberReturnPosition } from "@/lib/garage";
import type { ListingPrefill } from "@/lib/transparency/listing";
import { useListingParam } from "./ListingPrefill";

/* ------------------------------------------------------------------ */
/* Ouverture depuis l'adresse : ?v=annonce ou ?sim=simulation          */
/* ------------------------------------------------------------------ */

export interface ToolContext {
  listing: ListingPrefill | null;
  saved: Simulation | null;
}

/**
 * Le calculateur est pré-généré vide ; l'adresse est lue dans le navigateur
 * (limite Suspense) puis le calculateur est recréé avec l'annonce ou la
 * simulation demandée.
 */
export function ToolFromUrl({ tool, render }: { tool: SimTool; render: (ctx: ToolContext) => ReactNode }) {
  return (
    <Suspense fallback={render({ listing: null, saved: null })}>
      <ToolFromParams tool={tool} render={render} />
    </Suspense>
  );
}

function ToolFromParams({ tool, render }: { tool: SimTool; render: (ctx: ToolContext) => ReactNode }) {
  const s = useT().money.sim;
  const simId = useSearchParams().get("sim");
  const { listing, loading: listingLoading } = useListingParam();
  const auth = useAuth();
  const remote = useRemote<Simulation | null>(simId && auth.user ? `sim:${auth.user.id}:${simId}` : null, () => getSimulation(simId!));

  if (!simId) return <div key={listing?.id ?? (listingLoading ? "loading" : "manual")}>{render({ listing, saved: null })}</div>;

  let notice: string | null = null;
  if (auth.status === "loading" || remote.loading) notice = s.loading;
  else if (auth.status !== "signedIn") notice = s.loadSignIn;
  else if (remote.error || !remote.data || remote.data.tool !== tool) notice = s.loadMissing;

  const saved = notice ? null : remote.data;
  return (
    <div key={saved?.id ?? "empty"}>
      {notice && (
        <div className="mx-auto w-full max-w-[1400px] px-4 pt-6 sm:px-6 lg:px-8">
          <p role="status" className="rounded-xl bg-blue-tint px-4 py-3 text-sm text-blue-navy">
            {notice}{" "}
            {auth.status === "signedOut" && (
              <Link href={`/connexion?${new URLSearchParams({ next: `${SIM_PATH[tool]}?sim=${simId}` })}`} className="font-semibold text-blue">
                {s.login}
              </Link>
            )}
          </p>
        </div>
      )}
      {render({ listing: null, saved })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bouton « Enregistrer »                                              */
/* ------------------------------------------------------------------ */

export function SaveSimulation({
  tool,
  defaultName,
  inputs,
  summary,
  listingIds = [],
  saved,
  onRestore,
}: {
  tool: SimTool;
  defaultName: string;
  /** Saisie du calculateur, rechargée telle quelle à l'ouverture */
  inputs: Record<string, unknown>;
  summary: SimSummary;
  listingIds?: string[];
  /** Simulation ouverte depuis le compte (permet la mise à jour) */
  saved: Simulation | null;
  /** Saisie mise de côté avant la connexion, à remettre dans le calculateur */
  onRestore: (inputs: Record<string, unknown>) => void;
}) {
  const s = useT().money.sim;
  const auth = useAuth();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const nameId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"saved" | "updated" | null>(null);
  const [restored, setRestored] = useState(false);
  const [current, setCurrent] = useState<Simulation | null>(saved);

  // Retour de la connexion : la saisie mise de côté est reprise, puis la fenêtre s'ouvre.
  const signedIn = auth.status === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    const id = window.setTimeout(() => {
      const draft = takeDraft(tool);
      if (!draft) return;
      onRestore(draft.inputs);
      setName(draft.name);
      setRestored(true);
      setDone(null);
      setError(null);
      setOpen(true);
    }, 0);
    return () => window.clearTimeout(id);
    // Une seule reprise à la connexion ; onRestore change à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, tool]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Sans service d'authentification configuré, l'enregistrement n'existe pas : rien n'est affiché.
  if (auth.status === "disabled") return null;

  const draft = (n: string): SimulationDraft => ({ tool, name: n, inputs, summary, listingIds });

  function start() {
    setName(current?.name ?? defaultName);
    setDone(null);
    setError(null);
    setRestored(false);
    setOpen(true);
  }

  function leave(path: "/connexion" | "/inscription") {
    stashDraft(draft(name || defaultName));
    rememberReturnPosition();
    setOpen(false);
    router.push(path === "/connexion" ? `/connexion?${new URLSearchParams({ next: currentPath() })}` : path);
  }

  async function submit(e: { preventDefault(): void }, mode: "create" | "update") {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(s.required);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = mode === "update" && current ? await updateSimulation(current.id, draft(trimmed)) : await createSimulation(draft(trimmed));
      setCurrent(result);
      setDone(mode === "update" ? "updated" : "saved");
    } catch (err) {
      setError(isLimitError(err) ? s.limit : s.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-blue-deep"
      >
        <IconDownload className="h-4 w-4" /> {s.save}
      </button>

      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        aria-labelledby={`${nameId}-title`}
        className="m-auto w-[min(100%-2rem,460px)] rounded-3xl bg-white p-0 text-ink shadow-[0_30px_80px_-30px_rgba(7,15,34,0.55)] backdrop:bg-blue-navy/45 backdrop:backdrop-blur-[2px]"
      >
        <div className="relative p-6 sm:p-7">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={s.close}
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-deep hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          {!signedIn ? (
            <>
              <h2 id={`${nameId}-title`} className="pr-8 font-display text-xl font-bold text-blue-navy">
                {s.gateTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.gateText}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">{s.gateKeep}</p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button type="button" onClick={() => leave("/connexion")} className="btn-primary w-full">
                  {s.login}
                </button>
                <button type="button" onClick={() => leave("/inscription")} className="btn-secondary w-full">
                  {s.signup}
                </button>
              </div>
            </>
          ) : done ? (
            <div className="py-2 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-tint text-blue">
                <IconCheck className="h-5 w-5" />
              </span>
              <h2 id={`${nameId}-title`} role="status" className="mt-3 font-display text-lg font-bold text-blue-navy">
                {done === "updated" ? s.updated : s.saved}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{current?.name}</p>
              <div className="mt-5 flex flex-col gap-2.5">
                <Link href="/compte/simulations" className="btn-primary w-full">
                  {s.viewAll}
                </Link>
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary w-full">
                  {s.close}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => submit(e, current ? "update" : "create")} noValidate>
              <h2 id={`${nameId}-title`} className="pr-8 font-display text-xl font-bold text-blue-navy">
                {s.saveTitle}
              </h2>
              {restored && <p className="mt-2 rounded-lg bg-blue-tint px-3 py-2 text-xs text-blue-navy">{s.restored}</p>}
              <label htmlFor={nameId} className="mt-4 block text-xs font-semibold text-ink-soft">
                {s.nameLabel}
              </label>
              <input
                id={nameId}
                type="text"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={error === s.required || undefined}
                className="field mt-1.5 min-h-[2.6rem] py-2"
              />
              <p className="mt-2 text-xs leading-relaxed text-muted">{s.privacy}</p>
              {error && (
                <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                  {error}
                </p>
              )}
              <div className="mt-5 flex flex-col gap-2.5">
                <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
                  {current ? s.update.replace("{name}", current.name) : s.confirm}
                </button>
                {current && (
                  <button type="button" disabled={busy} onClick={(e) => submit(e, "create")} className="btn-secondary w-full disabled:opacity-60">
                    {s.saveNew}
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-muted hover:text-ink">
                  {s.cancel}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}

/** Zone d'actions de l'en-tête : enregistrer + réinitialiser */
export function ToolActions({ children, onReset }: { children: ReactNode; onReset: () => void }) {
  const m = useT().money;
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={onReset} className="text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep">
        {m.reset}
      </button>
      {children}
    </div>
  );
}

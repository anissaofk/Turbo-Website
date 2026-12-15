"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { IconCheck, IconHeart } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase, setRememberMe } from "@/lib/auth/client";
import { authErrorMessage } from "@/lib/auth/errors";
import {
  cancelPendingFavorite,
  currentPath,
  onFavoriteGate,
  rememberReturnPosition,
  takeReturnPosition,
} from "@/lib/garage";
import { Field, Notice } from "./AuthUi";
import { OAuthButtons } from "./OAuthButtons";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Favoris hors connexion : fenêtre d'authentification sur la page même (pas de
 * redirection), connexion intégrée, puis notification « ajouté ». L'inscription
 * exige la confirmation du courriel : elle se fait sur sa page, et le retour se
 * fait au même endroit (chemin, filtres et position de défilement conservés).
 */
export function FavoriteGate() {
  const t = useT();
  const g = t.garage.gate;
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"choice" | "login">("choice");
  const [toast, setToast] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signedIn = auth.status === "signedIn";

  useEffect(
    () =>
      onFavoriteGate((event) => {
        if (event.type === "open") {
          setView("choice");
          setFormError(null);
          setErrors({});
          setOpen(true);
        } else {
          setToast(true);
        }
      }),
    [],
  );

  // Connexion réussie : la fenêtre se ferme, le favori est ajouté par la synchronisation.
  const visible = open && !signedIn;
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (visible && !d.open) d.showModal();
    if (!visible && d.open) d.close();
  }, [visible]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(false), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Retour après inscription (le site reste monté d'une page à l'autre) :
  // même position de défilement, et rappel du favori ajouté.
  useEffect(() => {
    const back = takeReturnPosition();
    if (!back) return;
    // La page (résultats, images) se met en place : quelques essais suffisent.
    let tries = 0;
    const id = window.setInterval(() => {
      window.scrollTo({ top: back.y });
      if (tries === 0 && back.added) setToast(true);
      tries += 1;
      if (tries >= 8 || Math.abs(window.scrollY - back.y) < 4) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [pathname]);

  function dismiss() {
    cancelPendingFavorite();
    setOpen(false);
  }

  function leaveFor(path: "/inscription" | "/mot-de-passe-oublie") {
    rememberReturnPosition();
    setOpen(false);
    router.push(path);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) found.email = t.auth.errors.email;
    if (!password) found.password = t.auth.errors.required;
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setRememberMe(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setFormError(error.code === "email_not_confirmed" ? t.auth.login.unverified : authErrorMessage(error, t));
      return;
    }
    setPassword("");
    setOpen(false);
  }

  const available = auth.status !== "disabled";

  return (
    <>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dismiss();
        }}
        aria-labelledby="favorite-gate-title"
        className="m-auto w-[min(100%-2rem,440px)] rounded-3xl bg-white p-0 text-ink shadow-[0_30px_80px_-30px_rgba(7,15,34,0.55)] backdrop:bg-blue-navy/45 backdrop:backdrop-blur-[2px]"
      >
        <div className="relative p-6 sm:p-8">
          <button
            type="button"
            onClick={dismiss}
            aria-label={g.close}
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-deep hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue">
            <IconHeart className="h-6 w-6" />
          </span>

          {view === "choice" ? (
            <>
              <h2 id="favorite-gate-title" className="mt-5 pr-8 font-display text-[1.45rem] leading-tight font-bold text-ink">
                {g.title}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{g.copy}</p>
              {available ? (
                <div className="mt-7 space-y-2.5">
                  <button type="button" onClick={() => leaveFor("/inscription")} className="btn-primary w-full">
                    {g.create}
                  </button>
                  <button type="button" onClick={() => setView("login")} className="btn-secondary w-full">
                    {g.signIn}
                  </button>
                  <button
                    type="button"
                    onClick={dismiss}
                    className="block w-full rounded-full py-2.5 text-[14.5px] font-semibold text-muted transition-colors hover:text-ink"
                  >
                    {g.continue}
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <Notice tone="info">{g.unavailable}</Notice>
                  <button type="button" onClick={dismiss} className="btn-secondary w-full">
                    {g.continue}
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <h2 id="favorite-gate-title" className="mt-5 pr-8 font-display text-[1.45rem] leading-tight font-bold text-ink">
                {g.loginTitle}
              </h2>
              <p className="mt-2 text-[14.5px] text-muted">{g.loginCopy}</p>
              <div className="mt-6">
                <OAuthButtons next={currentPath()} />
              </div>
              <form noValidate onSubmit={submit} className="space-y-4">
                {formError && <Notice>{formError}</Notice>}
                <Field
                  label={t.auth.fields.email}
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={errors.email}
                  autoFocus
                />
                <Field
                  label={t.auth.fields.password}
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={errors.password}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => leaveFor("/mot-de-passe-oublie")}
                    className="text-[13.5px] font-semibold text-blue hover:text-blue-deep"
                  >
                    {t.auth.login.forgot}
                  </button>
                </div>
                <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary w-full">
                  {t.auth.login.submit}
                </button>
              </form>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <button type="button" onClick={() => setView("choice")} className="font-semibold text-muted hover:text-ink">
                  ← {g.back}
                </button>
                <span className="text-muted">
                  {t.auth.login.noAccount}{" "}
                  <button type="button" onClick={() => leaveFor("/inscription")} className="font-semibold text-blue hover:text-blue-deep">
                    {t.auth.login.create}
                  </button>
                </span>
              </div>
            </>
          )}
        </div>
      </dialog>

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8"
      >
        {toast && (
          <p className="animate-rise pointer-events-auto inline-flex items-center gap-2.5 rounded-full bg-blue-navy px-4 py-2.5 text-[14px] font-semibold text-white shadow-[0_18px_40px_-18px_rgba(7,15,34,0.7)]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
              <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            {g.added}
            <Link href="/compte/favoris" className="ml-1 text-blue-soft underline-offset-2 hover:underline">
              {g.view}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}

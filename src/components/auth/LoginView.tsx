"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase, safeNext, setRememberMe, siteUrl } from "@/lib/auth/client";
import { authErrorMessage, EMAIL_RE } from "@/lib/auth/errors";
import { AuthCard, Field, Notice } from "./AuthUi";
import { AuthUnavailable } from "./AuthUnavailable";
import { OAuthButtons } from "./OAuthButtons";

export function LoginView() {
  const t = useT();
  const l = t.auth.login;
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("next");
  const auth = useAuth();
  // Sans destination demandée : Autiva Business pour un compte professionnel.
  const next = safeNext(requested, auth.isAdmin ? "/admin" : auth.memberships.length ? "/pro" : "/compte");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  // Déjà connecté : on file vers la destination.
  useEffect(() => {
    if (auth.status === "signedIn") router.replace(next);
  }, [auth.status, next, router]);

  if (auth.status === "disabled") return <AuthUnavailable />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) nextErrors.email = t.auth.errors.email;
    if (!password) nextErrors.password = t.auth.errors.required;
    setErrors(nextErrors);
    setFormError(null);
    setUnverified(false);
    setResent(false);
    if (Object.keys(nextErrors).length) return;

    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setRememberMe(remember);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      if (error.code === "email_not_confirmed") setUnverified(true);
      else setFormError(authErrorMessage(error, t));
      return;
    }
    // La redirection suit le chargement du profil (effet ci-dessus).
  }

  async function resend() {
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: siteUrl("/auth/confirmer/") },
    });
    if (error) setFormError(authErrorMessage(error, t));
    else setResent(true);
  }

  return (
    <AuthCard
      title={l.title}
      subtitle={l.subtitle}
      footer={
        <>
          {l.noAccount}{" "}
          <Link href="/inscription" className="font-semibold text-blue hover:text-blue-deep">
            {l.create}
          </Link>
        </>
      }
    >
      <OAuthButtons next={next} />
      <form noValidate onSubmit={submit} className="space-y-5">
        {params.get("signedOut") === "1" && !formError && <Notice tone="info">{l.signedOut}</Notice>}
        {params.get("deleted") === "1" && !formError && <Notice tone="success">{l.deleted}</Notice>}
        {formError && <Notice>{formError}</Notice>}
        {unverified && (
          <Notice tone="info">
            <p>{l.unverified}</p>
            {resent ? (
              <p className="mt-2 font-semibold">{l.resent}</p>
            ) : (
              <button type="button" onClick={resend} className="mt-2 font-semibold underline underline-offset-2">
                {l.resend}
              </button>
            )}
          </Notice>
        )}
        <Field
          label={t.auth.fields.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <div>
          <Field
            label={t.auth.fields.password}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-[14px] text-ink-soft">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-[18px] w-[18px] accent-blue"
            />
            {l.remember}
          </label>
          <Link href="/mot-de-passe-oublie" className="text-[14px] font-semibold text-blue hover:text-blue-deep">
            {l.forgot}
          </Link>
        </div>
        <button type="submit" className="btn-primary w-full" aria-busy={busy || undefined} disabled={busy}>
          <span>{l.submit}</span>
        </button>
      </form>
    </AuthCard>
  );
}

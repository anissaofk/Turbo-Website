"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { IconMail } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase, siteUrl } from "@/lib/auth/client";
import { authErrorMessage, EMAIL_RE } from "@/lib/auth/errors";
import { AuthCard, Field, Notice } from "./AuthUi";
import { AuthUnavailable } from "./AuthUnavailable";

export function ForgotView() {
  const t = useT();
  const fg = t.auth.forgot;
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (auth.status === "disabled") return <AuthUnavailable />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!EMAIL_RE.test(email.trim())) {
      setError(t.auth.errors.email);
      return;
    }
    setError(null);
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: siteUrl("/auth/nouveau-mot-de-passe/"),
    });
    setBusy(false);
    // Même réponse que le compte existe ou non (pas d'énumération des adresses).
    if (err && (err.status === 429 || err.name === "AuthRetryableFetchError")) {
      setFormError(authErrorMessage(err, t));
      return;
    }
    setSent(true);
  }

  const back = (
    <Link href="/connexion" className="font-semibold text-blue hover:text-blue-deep">
      {fg.back}
    </Link>
  );

  if (sent) {
    return (
      <AuthCard title={fg.sentTitle} footer={back}>
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-soft text-blue">
            <IconMail className="h-7 w-7" />
          </span>
          <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">
            {fg.sentCopy.replace("{email}", email.trim())}
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={fg.title} subtitle={fg.subtitle} footer={back}>
      <form noValidate onSubmit={submit} className="space-y-5">
        {formError && <Notice>{formError}</Notice>}
        <Field
          label={t.auth.fields.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <button type="submit" className="btn-primary w-full" aria-busy={busy || undefined} disabled={busy}>
          <span>{fg.submit}</span>
        </button>
      </form>
    </AuthCard>
  );
}

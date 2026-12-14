"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { authErrorMessage, isStrongPassword } from "@/lib/auth/errors";
import { AuthCard, AuthSpinner, Field, Notice } from "./AuthUi";
import { AuthUnavailable } from "./AuthUnavailable";
import { verifyOnce } from "./verifyOnce";

export function ResetView() {
  const t = useT();
  const r = t.auth.reset;
  const params = useSearchParams();
  const router = useRouter();
  const auth = useAuth();
  const tokenHash = params.get("token_hash");
  const [link, setLink] = useState<"checking" | "ok" | "invalid">(tokenHash ? "checking" : "invalid");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!tokenHash) return;
    let alive = true;
    verifyOnce(tokenHash, "recovery").then((ok) => {
      if (alive) setLink(ok ? "ok" : "invalid");
    });
    return () => {
      alive = false;
    };
  }, [tokenHash]);

  if (auth.status === "disabled") return <AuthUnavailable />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!isStrongPassword(password)) found.password = t.auth.errors.passwordWeak;
    if (confirm !== password) found.confirm = t.auth.errors.passwordMismatch;
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setFormError(authErrorMessage(error, t));
      return;
    }
    setDone(true);
    window.setTimeout(() => router.replace("/compte"), 1500);
  }

  if (link === "checking") {
    return (
      <AuthCard title={r.title}>
        <AuthSpinner label={r.checking} />
      </AuthCard>
    );
  }

  if (link === "invalid") {
    return (
      <AuthCard title={r.title} subtitle={r.invalid}>
        <Link href="/mot-de-passe-oublie" className="btn-primary w-full">
          {r.newLink}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={r.title} subtitle={r.subtitle}>
      {done ? (
        <Notice tone="success">{r.done}</Notice>
      ) : (
        <form noValidate onSubmit={submit} className="space-y-5">
          {formError && <Notice>{formError}</Notice>}
          <Field
            label={t.auth.fields.newPassword}
            type="password"
            name="new-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            hint={t.auth.fields.passwordHint}
          />
          <Field
            label={t.auth.fields.passwordConfirm}
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={errors.confirm}
          />
          <button type="submit" className="btn-primary w-full" aria-busy={busy || undefined} disabled={busy}>
            <span>{r.submit}</span>
          </button>
        </form>
      )}
    </AuthCard>
  );
}

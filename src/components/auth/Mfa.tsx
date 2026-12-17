"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { IconShield } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { Notice } from "./AuthUi";

type Factor = { id: string; status: string; created_at: string };

/** Facteurs TOTP de l'utilisateur (application d'authentification). */
export function useTotpFactors() {
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.all ?? []).filter((f) => f.factor_type === "totp") as Factor[]);
  }, []);
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.mfa.listFactors().then(({ data }) => {
      if (alive) setFactors((data?.all ?? []).filter((f) => f.factor_type === "totp") as Factor[]);
    });
    return () => {
      alive = false;
    };
  }, []);
  return { factors, verified: factors?.find((f) => f.status === "verified") ?? null, reload: load };
}

function CodeInput({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const m = useT().auth.mfa;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink">
        {m.codeLabel}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        className="field max-w-[12rem] text-center font-mono text-[1.25rem] tracking-[0.35em]"
      />
    </div>
  );
}

/**
 * Activation de la double authentification : code QR (ou clé à saisir)
 * pour l'application d'authentification, puis confirmation par un code.
 */
export function MfaEnroll({ onDone }: { onDone?: () => void }) {
  const t = useT();
  const m = t.auth.mfa;
  const auth = useAuth();
  const [enrollment, setEnrollment] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    // Une tentative précédente non confirmée bloquerait la nouvelle.
    const { data: list } = await supabase.auth.mfa.listFactors();
    await Promise.all(
      (list?.all ?? [])
        .filter((f) => f.factor_type === "totp" && f.status !== "verified")
        .map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })),
    );
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Autiva ${new Date().toISOString()}`,
      issuer: "Autiva",
    });
    setBusy(false);
    if (err || !data) {
      setError(t.auth.errors.generic);
      return;
    }
    setEnrollment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase || !enrollment) return;
    if (code.length !== 6) {
      setError(m.codeInvalid);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.id, code });
    setBusy(false);
    if (err) {
      setError(m.codeInvalid);
      return;
    }
    await auth.refresh();
    onDone?.();
  }

  if (!enrollment) {
    return (
      <div className="space-y-4">
        {error && <Notice>{error}</Notice>}
        <ol className="list-decimal space-y-1 pl-5 text-[14px] leading-relaxed text-ink-soft">
          <li>{m.step1}</li>
          <li>{m.step2}</li>
          <li>{m.step3}</li>
        </ol>
        <button type="button" onClick={start} disabled={busy} aria-busy={busy || undefined} className="btn-primary">
          <span>{m.enable}</span>
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={verify} noValidate className="space-y-5">
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        {/* Code QR fourni par Supabase (image SVG en data URL). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enrollment.qr} alt={m.qrAlt} className="h-44 w-44 shrink-0 rounded-xl border border-line bg-white p-2" />
        <div className="min-w-0 space-y-2 text-[14px] leading-relaxed text-ink-soft">
          <p>{m.scan}</p>
          <p className="text-[13px] text-muted">{m.manual}</p>
          <code className="block rounded-lg bg-paper px-3 py-2 font-mono text-[13px] break-all text-ink select-all">
            {enrollment.secret}
          </code>
        </div>
      </div>
      <CodeInput id="mfa-enroll-code" value={code} onChange={setCode} />
      <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary">
        <span>{m.confirm}</span>
      </button>
    </form>
  );
}

/** Saisie du code à six chiffres pour passer la session en aal2. */
export function MfaChallenge({ factorId, onDone }: { factorId: string; onDone?: () => void }) {
  const t = useT();
  const m = t.auth.mfa;
  const auth = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function verify(event: FormEvent) {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    if (code.length !== 6) {
      setError(m.codeInvalid);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (err) {
      setCode("");
      setError(m.codeInvalid);
      return;
    }
    await auth.refresh();
    onDone?.();
  }

  return (
    <form onSubmit={verify} noValidate className="space-y-4">
      {error && <Notice>{error}</Notice>}
      <p className="text-[14px] leading-relaxed text-ink-soft">{m.challengeCopy}</p>
      <CodeInput id="mfa-challenge-code" value={code} onChange={setCode} />
      <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary">
        <span>{m.verify}</span>
      </button>
    </form>
  );
}

/** Section « Double authentification » des paramètres. */
export function MfaSettings() {
  const t = useT();
  const m = t.auth.mfa;
  const auth = useAuth();
  const { factors, verified, reload } = useTotpFactors();
  const [mode, setMode] = useState<"idle" | "enroll" | "confirmDisable">("idle");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const isPro = auth.memberships.length > 0;

  async function disable() {
    const supabase = getSupabase();
    if (!supabase || !verified) return;
    const { error } = await supabase.auth.mfa.unenroll({ factorId: verified.id });
    if (error) {
      setMessage({ tone: "error", text: t.auth.errors.generic });
      return;
    }
    // La session repasse en aal1 au prochain rafraîchissement du jeton.
    await supabase.auth.refreshSession();
    await reload();
    await auth.refresh();
    setMode("idle");
    setMessage({ tone: "success", text: m.disabled });
  }

  if (factors === null) return <p className="text-[14px] text-muted">{t.dash.loading}</p>;

  return (
    <div className="space-y-4">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {verified ? (
        <>
          <p className="flex items-center gap-2 text-[14.5px] font-semibold text-emerald-700">
            <IconShield className="h-5 w-5" />
            {m.active}
          </p>
          {isPro && <p className="text-[13.5px] text-muted">{m.requiredPro}</p>}
          {mode === "confirmDisable" ? (
            auth.mfa.current === "aal2" ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[14px] text-ink-soft">{m.disableConfirm}</span>
                <button type="button" onClick={disable} className="btn-secondary !border-red-200 !text-red-700">
                  {m.disable}
                </button>
                <button type="button" onClick={() => setMode("idle")} className="btn-secondary">
                  {m.cancel}
                </button>
              </div>
            ) : (
              <MfaChallenge factorId={verified.id} />
            )
          ) : (
            !isPro && (
              <button type="button" onClick={() => setMode("confirmDisable")} className="btn-secondary">
                {m.disable}
              </button>
            )
          )}
        </>
      ) : mode === "enroll" ? (
        <MfaEnroll
          onDone={() => {
            void reload();
            setMode("idle");
            setMessage({ tone: "success", text: m.enabled });
          }}
        />
      ) : (
        <>
          <p className="text-[14px] leading-relaxed text-ink-soft">{isPro ? m.introPro : m.intro}</p>
          <button type="button" onClick={() => setMode("enroll")} className="btn-primary">
            {m.enable}
          </button>
        </>
      )}
    </div>
  );
}

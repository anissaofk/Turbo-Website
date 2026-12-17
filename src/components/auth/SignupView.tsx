"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { IconBuilding, IconChevron, IconMail, IconUser } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { LOCALES, type Locale } from "@/i18n/dictionaries";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase, siteUrl } from "@/lib/auth/client";
import { authErrorMessage, EMAIL_RE, isStrongPassword, PHONE_RE } from "@/lib/auth/errors";
import { cn } from "@/lib/utils";
import { AuthCard, Field, FieldError, Notice } from "./AuthUi";
import { AuthUnavailable } from "./AuthUnavailable";
import { ProSignupForm } from "./ProSignupView";

type Form = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
  locale: Locale;
  terms: boolean;
};
type Errors = Partial<Record<keyof Form, string>>;

export function SignupView() {
  const { t, locale } = useLanguage();
  const s = t.auth.signup;
  const router = useRouter();
  const auth = useAuth();
  const [step, setStep] = useState<"type" | "details" | "pro" | "sent">("type");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (auth.status === "signedIn") router.replace("/compte");
  }, [auth.status, router]);

  if (auth.status === "disabled") return <AuthUnavailable />;

  if (step === "sent") return <CheckEmail email={sentTo} />;

  if (step === "pro") {
    return (
      <ProSignupForm
        locale={locale}
        localeField={(value, onChange) => <LocaleField value={value} onChange={onChange} />}
        onBack={() => setStep("type")}
        onSent={(email) => {
          setSentTo(email);
          setStep("sent");
        }}
      />
    );
  }

  if (step === "details") {
    return (
      <DetailsForm
        defaultLocale={locale}
        onBack={() => setStep("type")}
        onSent={(email) => {
          setSentTo(email);
          setStep("sent");
        }}
      />
    );
  }

  return (
    <AuthCard
      wide
      title={s.title}
      subtitle={s.subtitle}
      footer={
        <>
          {s.haveAccount}{" "}
          <Link href="/connexion" className="font-semibold text-blue hover:text-blue-deep">
            {s.signIn}
          </Link>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setStep("details")}
          className="group flex flex-col rounded-2xl border border-line bg-white p-6 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-blue/50 hover:shadow-[0_16px_40px_-24px_rgba(0,102,255,0.45)] focus-visible:ring-2 focus-visible:ring-blue/40 focus-visible:outline-none"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-soft text-blue">
            <IconUser className="h-[22px] w-[22px]" />
          </span>
          <span className="mt-4 font-display text-[1.1rem] font-bold text-ink">{s.individualTitle}</span>
          <span className="mt-1.5 flex-1 text-[14.5px] leading-relaxed text-muted">{s.individualCopy}</span>
          <span className="mt-5 inline-flex items-center gap-1 text-[14px] font-semibold text-blue">
            {s.choose}
            <IconChevron className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStep("pro")}
          className="group flex flex-col rounded-2xl border border-line bg-white p-6 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-blue/50 hover:shadow-[0_16px_40px_-24px_rgba(0,102,255,0.45)] focus-visible:ring-2 focus-visible:ring-blue/40 focus-visible:outline-none"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-navy text-white">
            <IconBuilding className="h-[22px] w-[22px]" />
          </span>
          <span className="mt-4 font-display text-[1.1rem] font-bold text-ink">{s.proTitle}</span>
          <span className="mt-1.5 flex-1 text-[14.5px] leading-relaxed text-muted">{s.proCopy}</span>
          <span className="mt-3 text-[13px] leading-relaxed text-ink-soft">{s.proVerified}</span>
          <span className="mt-5 inline-flex items-center gap-1 text-[14px] font-semibold text-blue">
            {s.choose}
            <IconChevron className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </div>
    </AuthCard>
  );
}

function DetailsForm({
  defaultLocale,
  onBack,
  onSent,
}: {
  defaultLocale: Locale;
  onBack: () => void;
  onSent: (email: string) => void;
}) {
  const { t } = useLanguage();
  const s = t.auth.signup;
  const f = t.auth.fields;
  const e = t.auth.errors;
  const [form, setForm] = useState<Form>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    locale: defaultLocale,
    terms: false,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validate(): Errors {
    const out: Errors = {};
    if (!form.firstName.trim()) out.firstName = e.required;
    else if (form.firstName.trim().length > 80) out.firstName = e.name;
    if (!form.lastName.trim()) out.lastName = e.required;
    else if (form.lastName.trim().length > 80) out.lastName = e.name;
    if (!EMAIL_RE.test(form.email.trim())) out.email = e.email;
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) out.phone = e.phone;
    if (!isStrongPassword(form.password)) out.password = e.passwordWeak;
    if (form.confirm !== form.password) out.confirm = e.passwordMismatch;
    if (!form.terms) out.terms = e.terms;
    return out;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    const email = form.email.trim();
    const { error } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: {
        emailRedirectTo: siteUrl("/auth/confirmer/"),
        // Validées de nouveau par la base (déclencheur handle_new_user).
        data: {
          first_name: form.firstName.trim(),
          last_name: form.lastName.trim(),
          phone: form.phone.trim() || null,
          locale: form.locale,
          account_type: "individual",
          terms_accepted: form.terms,
        },
      },
    });
    setBusy(false);
    if (error) {
      setFormError(authErrorMessage(error, t));
      return;
    }
    onSent(email);
  }

  return (
    <AuthCard title={s.detailsTitle} subtitle={s.detailsSubtitle}>
      <button
        type="button"
        onClick={onBack}
        className="-mt-3 mb-6 inline-flex items-center gap-1 text-[14px] font-semibold text-blue hover:text-blue-deep"
      >
        <IconChevron className="h-4 w-4 rotate-180" />
        {s.back}
      </button>
      <form noValidate onSubmit={submit} className="space-y-5">
        {formError && <Notice>{formError}</Notice>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={f.firstName}
            name="given-name"
            autoComplete="given-name"
            maxLength={80}
            value={form.firstName}
            onChange={(ev) => set("firstName", ev.target.value)}
            error={errors.firstName}
          />
          <Field
            label={f.lastName}
            name="family-name"
            autoComplete="family-name"
            maxLength={80}
            value={form.lastName}
            onChange={(ev) => set("lastName", ev.target.value)}
            error={errors.lastName}
          />
        </div>
        <Field
          label={f.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={(ev) => set("email", ev.target.value)}
          error={errors.email}
        />
        <Field
          label={f.phone}
          optional
          type="tel"
          name="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={20}
          value={form.phone}
          onChange={(ev) => set("phone", ev.target.value)}
          error={errors.phone}
        />
        <Field
          label={f.password}
          type="password"
          name="new-password"
          autoComplete="new-password"
          value={form.password}
          onChange={(ev) => set("password", ev.target.value)}
          error={errors.password}
          hint={f.passwordHint}
        />
        <Field
          label={f.passwordConfirm}
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(ev) => set("confirm", ev.target.value)}
          error={errors.confirm}
        />
        <LocaleField value={form.locale} onChange={(v) => set("locale", v)} />
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink-soft">
            <input
              type="checkbox"
              checked={form.terms}
              onChange={(ev) => set("terms", ev.target.checked)}
              aria-invalid={errors.terms ? true : undefined}
              className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-blue"
            />
            <span>
              {s.termsBefore}
              <Link href="/conditions" target="_blank" className="font-semibold text-blue underline-offset-2 hover:underline">
                {s.termsLink}
              </Link>
              {s.termsMiddle}
              <Link href="/confidentialite" target="_blank" className="font-semibold text-blue underline-offset-2 hover:underline">
                {s.privacyLink}
              </Link>
              {s.termsAfter}
            </span>
          </label>
          <FieldError message={errors.terms} />
        </div>
        <button type="submit" className="btn-primary w-full" aria-busy={busy || undefined} disabled={busy}>
          <span>{s.submit}</span>
        </button>
      </form>
    </AuthCard>
  );
}

function LocaleField({ value, onChange }: { value: Locale; onChange: (v: Locale) => void }) {
  const { t } = useLanguage();
  return (
    <fieldset>
      <legend className="mb-1.5 block text-[13.5px] font-semibold text-ink">{t.auth.fields.locale}</legend>
      <div className="grid grid-cols-3 gap-2">
        {LOCALES.map((l) => (
          <label
            key={l.code}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-[14px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
              value === l.code
                ? "border-blue bg-blue-soft text-blue-deep"
                : "border-line text-ink-soft hover:border-line-strong",
            )}
          >
            <input
              type="radio"
              name="locale"
              value={l.code}
              checked={value === l.code}
              onChange={() => onChange(l.code)}
              className="sr-only"
            />
            {l.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CheckEmail({ email }: { email: string }) {
  const { t } = useLanguage();
  const s = t.auth.signup;
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function resend() {
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: siteUrl("/auth/confirmer/") },
    });
    if (error) {
      setState("error");
      setMessage(authErrorMessage(error, t));
    } else setState("sent");
  }

  return (
    <AuthCard title={s.checkTitle}>
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-soft text-blue">
          <IconMail className="h-7 w-7" />
        </span>
        <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">
          {s.checkCopy.replace("{email}", email)}
        </p>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">{s.checkSpam}</p>
        <div className="mt-6 w-full space-y-3">
          {state === "sent" && <Notice tone="success">{s.resent}</Notice>}
          {state === "error" && message && <Notice>{message}</Notice>}
          <button type="button" onClick={resend} className="btn-secondary w-full">
            {s.resend}
          </button>
          <Link href="/connexion" className="btn-primary w-full">
            {s.signIn}
          </Link>
        </div>
      </div>
    </AuthCard>
  );
}

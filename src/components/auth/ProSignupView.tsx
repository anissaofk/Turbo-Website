"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { IconCheck, IconChevron } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { Locale } from "@/i18n/dictionaries";
import { getSupabase, siteUrl } from "@/lib/auth/client";
import { authErrorMessage, EMAIL_RE, isStrongPassword, PHONE_RE } from "@/lib/auth/errors";
import { cn } from "@/lib/utils";
import { AuthCard, Field, FieldError, Notice } from "./AuthUi";

export const ORG_KINDS = ["dealer", "independent", "garage", "inspection", "rental", "other"] as const;
export const PROVINCES = ["QC", "ON", "NB", "NS", "PE", "NL", "MB", "SK", "AB", "BC", "YT", "NT", "NU"] as const;
export const POSTAL_RE = /^[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]$/i;
const NEQ_RE = /^[0-9]{10}$/;
const URL_RE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i;

type Form = {
  kind: string;
  commercialName: string;
  legalName: string;
  neq: string;
  dealerPermit: string;
  website: string;
  address: string;
  postalCode: string;
  city: string;
  province: string;
  bizPhone: string;
  bizEmail: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
  terms: boolean;
};
type Errors = Partial<Record<keyof Form, string>>;

/**
 * Inscription professionnelle. L'entreprise est créée « en attente de
 * vérification » : aucune fonctionnalité professionnelle sensible n'est
 * active avant la vérification par Autiva.
 */
export function ProSignupForm({
  locale,
  localeField,
  onBack,
  onSent,
}: {
  locale: Locale;
  localeField: (value: Locale, onChange: (v: Locale) => void) => ReactNode;
  onBack: () => void;
  onSent: (email: string) => void;
}) {
  const { t } = useLanguage();
  const ps = t.auth.proSignup;
  const f = t.auth.fields;
  const e = t.auth.errors;
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>({
    kind: "", commercialName: "", legalName: "", neq: "", dealerPermit: "", website: "",
    address: "", postalCode: "", city: "", province: "QC", bizPhone: "", bizEmail: "",
    firstName: "", lastName: "", jobTitle: "", email: "", phone: "", password: "", confirm: "", terms: false,
  });
  const [userLocale, setUserLocale] = useState<Locale>(locale);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validate(index: number): Errors {
    const out: Errors = {};
    const v = (k: keyof Form) => String(form[k]).trim();
    if (index === 0) {
      if (!form.kind) out.kind = ps.errors.kind;
      if (!v("commercialName")) out.commercialName = e.required;
      if (!v("legalName")) out.legalName = e.required;
      if (v("neq") && !NEQ_RE.test(v("neq").replace(/\s/g, ""))) out.neq = ps.errors.neq;
      if (v("website") && !URL_RE.test(v("website"))) out.website = ps.errors.website;
    }
    if (index === 1) {
      if (v("address").length < 3) out.address = e.required;
      if (!POSTAL_RE.test(v("postalCode"))) out.postalCode = ps.errors.postal;
      if (!v("city")) out.city = e.required;
      if (!PHONE_RE.test(v("bizPhone"))) out.bizPhone = e.phone;
      if (!EMAIL_RE.test(v("bizEmail"))) out.bizEmail = e.email;
    }
    if (index === 2) {
      if (!v("firstName")) out.firstName = e.required;
      if (!v("lastName")) out.lastName = e.required;
      if (!v("jobTitle")) out.jobTitle = e.required;
      if (!EMAIL_RE.test(v("email"))) out.email = e.email;
      if (!PHONE_RE.test(v("phone"))) out.phone = e.phone;
      if (!isStrongPassword(form.password)) out.password = e.passwordWeak;
      if (form.confirm !== form.password) out.confirm = e.passwordMismatch;
      if (!form.terms) out.terms = e.terms;
    }
    return out;
  }

  function next(event: FormEvent) {
    event.preventDefault();
    const found = validate(step);
    setErrors(found);
    if (Object.keys(found).length) return;
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    for (const index of [0, 1, 2]) {
      const found = validate(index);
      if (Object.keys(found).length) {
        setErrors(found);
        setStep(index);
        return;
      }
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setFormError(null);
    const email = form.email.trim();
    const { error } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: {
        emailRedirectTo: siteUrl("/auth/confirmer/"),
        // Tout est revalidé par la base (déclencheur handle_new_user).
        data: {
          first_name: form.firstName.trim(),
          last_name: form.lastName.trim(),
          phone: form.phone.trim(),
          locale: userLocale,
          account_type: "professional",
          terms_accepted: form.terms,
          business: {
            kind: form.kind,
            commercial_name: form.commercialName.trim(),
            legal_name: form.legalName.trim(),
            neq: form.neq.replace(/\s/g, ""),
            dealer_permit: form.dealerPermit.trim(),
            website: form.website.trim(),
            address: form.address.trim(),
            postal_code: form.postalCode.trim().toUpperCase(),
            city: form.city.trim(),
            province: form.province,
            phone: form.bizPhone.trim(),
            email: form.bizEmail.trim(),
            job_title: form.jobTitle.trim(),
          },
        },
      },
    });
    setBusy(false);
    if (error) {
      // Refus de la base (donnée mal formée) : message générique.
      setFormError(error.status === 500 || error.code === "unexpected_failure" ? ps.errors.server : authErrorMessage(error, t));
      return;
    }
    onSent(email);
  }

  const steps = [ps.steps.company, ps.steps.contact, ps.steps.manager];
  const last = step === steps.length - 1;

  return (
    <AuthCard wide title={ps.title} subtitle={ps.subtitle}>
      <button
        type="button"
        onClick={step === 0 ? onBack : () => setStep(step - 1)}
        className="-mt-3 mb-6 inline-flex items-center gap-1 text-[14px] font-semibold text-blue hover:text-blue-deep"
      >
        <IconChevron className="h-4 w-4 rotate-180" />
        {step === 0 ? t.auth.signup.back : ps.previous}
      </button>

      <ol className="mb-7 grid grid-cols-3 gap-2" aria-label={ps.stepsLabel}>
        {steps.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}>
            <span className={cn("block h-1 rounded-full", i <= step ? "bg-blue" : "bg-line")} />
            <span
              className={cn(
                "mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold",
                i === step ? "text-ink" : i < step ? "text-blue-deep" : "text-muted",
              )}
            >
              {i < step && <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />}
              <span className="truncate">{label}</span>
            </span>
          </li>
        ))}
      </ol>

      <form noValidate onSubmit={last ? submit : next} className="space-y-5">
        {formError && <Notice>{formError}</Notice>}

        {step === 0 && (
          <>
            <fieldset>
              <legend className="mb-2 block text-[13.5px] font-semibold text-ink">{ps.kind}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {ORG_KINDS.map((k) => (
                  <label
                    key={k}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[14.5px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
                      form.kind === k ? "border-blue bg-blue-soft font-semibold text-blue-deep" : "border-line text-ink-soft hover:border-line-strong",
                    )}
                  >
                    <input type="radio" name="kind" value={k} checked={form.kind === k} onChange={() => set("kind", k)} className="h-4 w-4 accent-blue" />
                    {ps.kinds[k]}
                  </label>
                ))}
              </div>
              <FieldError message={errors.kind} />
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={ps.commercialName} autoComplete="organization" maxLength={160} value={form.commercialName} onChange={(ev) => set("commercialName", ev.target.value)} error={errors.commercialName} />
              <Field label={ps.legalName} maxLength={200} value={form.legalName} onChange={(ev) => set("legalName", ev.target.value)} error={errors.legalName} hint={ps.legalNameHint} />
              <Field label={ps.neq} optional inputMode="numeric" maxLength={12} value={form.neq} onChange={(ev) => set("neq", ev.target.value)} error={errors.neq} hint={ps.neqHint} />
              <Field label={ps.dealerPermit} optional maxLength={40} value={form.dealerPermit} onChange={(ev) => set("dealerPermit", ev.target.value)} hint={ps.dealerPermitHint} />
            </div>
            <Field label={ps.website} optional type="url" inputMode="url" autoComplete="url" maxLength={300} value={form.website} onChange={(ev) => set("website", ev.target.value)} error={errors.website} />
          </>
        )}

        {step === 1 && (
          <>
            <Field label={ps.address} autoComplete="street-address" maxLength={300} value={form.address} onChange={(ev) => set("address", ev.target.value)} error={errors.address} />
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label={ps.postalCode} autoComplete="postal-code" maxLength={7} value={form.postalCode} onChange={(ev) => set("postalCode", ev.target.value.toUpperCase())} error={errors.postalCode} />
              <Field label={ps.city} autoComplete="address-level2" maxLength={120} value={form.city} onChange={(ev) => set("city", ev.target.value)} error={errors.city} />
              <div>
                <label htmlFor="pro-province" className="mb-1.5 block text-[13.5px] font-semibold text-ink">{ps.province}</label>
                <select id="pro-province" value={form.province} onChange={(ev) => set("province", ev.target.value)} className="field" autoComplete="address-level1">
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>{ps.provinces[p]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={ps.bizPhone} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={form.bizPhone} onChange={(ev) => set("bizPhone", ev.target.value)} error={errors.bizPhone} />
              <Field label={ps.bizEmail} type="email" inputMode="email" maxLength={200} value={form.bizEmail} onChange={(ev) => set("bizEmail", ev.target.value)} error={errors.bizEmail} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="text-[14px] leading-relaxed text-muted">{ps.managerIntro}</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={f.firstName} autoComplete="given-name" maxLength={80} value={form.firstName} onChange={(ev) => set("firstName", ev.target.value)} error={errors.firstName} />
              <Field label={f.lastName} autoComplete="family-name" maxLength={80} value={form.lastName} onChange={(ev) => set("lastName", ev.target.value)} error={errors.lastName} />
            </div>
            <Field label={ps.jobTitle} autoComplete="organization-title" maxLength={120} value={form.jobTitle} onChange={(ev) => set("jobTitle", ev.target.value)} error={errors.jobTitle} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={f.email} type="email" name="email" inputMode="email" autoComplete="email" value={form.email} onChange={(ev) => set("email", ev.target.value)} error={errors.email} hint={ps.emailHint} />
              <Field label={ps.phone} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={form.phone} onChange={(ev) => set("phone", ev.target.value)} error={errors.phone} />
            </div>
            <Field label={f.password} type="password" name="new-password" autoComplete="new-password" value={form.password} onChange={(ev) => set("password", ev.target.value)} error={errors.password} hint={f.passwordHint} />
            <Field label={f.passwordConfirm} type="password" name="confirm-password" autoComplete="new-password" value={form.confirm} onChange={(ev) => set("confirm", ev.target.value)} error={errors.confirm} />
            {localeField(userLocale, setUserLocale)}
            <Notice tone="info">{ps.verificationNote}</Notice>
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
                  {t.auth.signup.termsBefore}
                  <Link href="/conditions" target="_blank" className="font-semibold text-blue underline-offset-2 hover:underline">
                    {t.auth.signup.termsLink}
                  </Link>
                  {t.auth.signup.termsMiddle}
                  <Link href="/confidentialite" target="_blank" className="font-semibold text-blue underline-offset-2 hover:underline">
                    {t.auth.signup.privacyLink}
                  </Link>
                  {t.auth.signup.termsAfter}
                </span>
              </label>
              <FieldError message={errors.terms} />
            </div>
          </>
        )}

        <button type="submit" className="btn-primary w-full" aria-busy={busy || undefined} disabled={busy}>
          <span>{last ? ps.submit : ps.next}</span>
        </button>
      </form>
    </AuthCard>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { IconEye, IconImage, IconPlus, IconTrash } from "@/components/icons";
import { Field, Notice } from "@/components/auth/AuthUi";
import { PROVINCES, POSTAL_RE } from "@/components/auth/ProSignupView";
import { PageHead, Panel } from "@/components/account/AccountShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { processImage } from "@/lib/account/images";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { EMAIL_RE, PHONE_RE } from "@/lib/auth/errors";
import {
  DAYS,
  ORG_MEDIA_BUCKET,
  SERVICES,
  orgMediaUrl,
  useOrganization,
  type Establishment,
  type Hours,
  type Organization,
} from "@/lib/pro/data";
import { cn } from "@/lib/utils";
import { normalizeExternalUrl } from "@/lib/externalUrl";
import { Locked, usePro } from "./ProShell";

type Status = { tone: "success" | "error"; text: string } | null;
const URL_RE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i;

export function EstablishmentView() {
  const t = useLanguage().t;
  const e = t.pro.establishment;
  const { org, role, verified } = usePro();
  const details = useOrganization(org.id);
  const allowed = role === "owner" || role === "manager";

  if (!allowed) return (<><PageHead title={e.title} /><Locked title={t.pro.locked.roleTitle} copy={t.pro.locked.roleCopy} /></>);

  return (
    <>
      <PageHead
        title={e.title}
        subtitle={e.subtitle}
        action={
          org.slug && (
            <Link href={`/entreprise?id=${org.slug}`} className="btn-secondary">
              <IconEye className="h-4 w-4" />
              {verified ? e.viewPublic : e.preview}
            </Link>
          )
        }
      />
      {!verified && (
        <div className="mb-6">
          <Notice tone="info">{e.notPublished}</Notice>
        </div>
      )}
      {details.loading && <p className="text-[14px] text-muted">{t.dash.loading}</p>}
      {details.error && <Notice>{t.auth.errors.generic}</Notice>}
      {details.data && (
        <div className="space-y-6">
          <MediaPanel org={details.data.org} onSaved={details.reload} />
          <ProfilePanel key={details.data.org.id} org={details.data.org} onSaved={details.reload} />
          <IdentityPanel org={details.data.org} />
          <Panel
            title={e.establishments}
            action={
              role === "owner" && (
                <AddEstablishment orgId={org.id} disabled={!verified} onAdded={details.reload} />
              )
            }
          >
            {!verified && role === "owner" && <p className="mb-4 text-[13.5px] text-muted">{e.addAfterVerification}</p>}
            <div className="space-y-5">
              {details.data.establishments.map((est) => (
                <EstablishmentForm key={est.id} est={est} canDelete={role === "owner" && verified && !est.is_main} onSaved={details.reload} />
              ))}
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}

function MediaPanel({ org, onSaved }: { org: Organization; onSaved: () => void }) {
  const t = useLanguage().t;
  const e = t.pro.establishment;
  const auth = useAuth();
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<"logo" | "cover" | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  async function upload(kind: "logo" | "cover", file: File) {
    setStatus(null);
    const processed = await processImage(file, kind === "logo" ? { maxSize: 512, square: true } : { maxSize: 1920 });
    if (typeof processed === "string") {
      setStatus({ tone: "error", text: t.dash.settings.photoErrors[processed] });
      return;
    }
    setBusy(kind);
    const supabase = getSupabase()!;
    const path = `${org.id}/${kind}.jpg`;
    const up = await supabase.storage.from(ORG_MEDIA_BUCKET).upload(path, processed.blob, { contentType: "image/jpeg", upsert: true });
    const url = orgMediaUrl(path);
    const { error } = up.error
      ? up
      : await supabase.from("organizations").update(kind === "logo" ? { logo_url: url } : { cover_url: url }).eq("id", org.id);
    setBusy(null);
    if (error) {
      setStatus({ tone: "error", text: t.auth.errors.generic });
      return;
    }
    setStatus({ tone: "success", text: e.mediaSaved });
    onSaved();
    if (kind === "logo") void auth.refresh();
  }

  async function remove(kind: "logo" | "cover") {
    const supabase = getSupabase()!;
    await supabase.storage.from(ORG_MEDIA_BUCKET).remove([`${org.id}/${kind}.jpg`]);
    await supabase.from("organizations").update(kind === "logo" ? { logo_url: null } : { cover_url: null }).eq("id", org.id);
    onSaved();
    if (kind === "logo") void auth.refresh();
  }

  const picker = (kind: "logo" | "cover", ref: React.RefObject<HTMLInputElement | null>) => (
    <input
      ref={ref}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      tabIndex={-1}
      onChange={(ev) => {
        const file = ev.target.files?.[0];
        ev.target.value = "";
        if (file) void upload(kind, file);
      }}
    />
  );

  return (
    <Panel title={e.media}>
      {status && <div className="mb-4"><Notice tone={status.tone}>{status.text}</Notice></div>}
      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="relative aspect-[3/1] bg-gradient-to-br from-blue-navy to-blue-deep">
          {org.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={org.cover_url} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
          <div className="relative z-10 -mt-10 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-white shadow-sm">
            {org.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_url} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="font-display text-[1.6rem] font-bold text-blue">{org.commercial_name.charAt(0)}</span>
            )}
          </div>
          <p className="pb-1 font-display text-[1.15rem] font-bold text-ink">{org.commercial_name}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {picker("logo", logoInput)}
        {picker("cover", coverInput)}
        <button type="button" onClick={() => logoInput.current?.click()} disabled={busy !== null} aria-busy={busy === "logo" || undefined} className="btn-secondary">
          <IconImage className="h-4 w-4" />
          <span>{org.logo_url ? e.changeLogo : e.addLogo}</span>
        </button>
        <button type="button" onClick={() => coverInput.current?.click()} disabled={busy !== null} aria-busy={busy === "cover" || undefined} className="btn-secondary">
          <IconImage className="h-4 w-4" />
          <span>{org.cover_url ? e.changeCover : e.addCover}</span>
        </button>
        {org.logo_url && <button type="button" onClick={() => remove("logo")} className="btn-secondary"><IconTrash className="h-4 w-4" />{e.removeLogo}</button>}
        {org.cover_url && <button type="button" onClick={() => remove("cover")} className="btn-secondary"><IconTrash className="h-4 w-4" />{e.removeCover}</button>}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">{e.mediaHint}</p>
    </Panel>
  );
}

function ProfilePanel({ org, onSaved }: { org: Organization; onSaved: () => void }) {
  const t = useLanguage().t;
  const e = t.pro.establishment;
  const [description, setDescription] = useState(org.description ?? "");
  const [services, setServices] = useState<string[]>(org.services ?? []);
  const [website, setWebsite] = useState(org.website ?? "");
  const [inventoryUrl, setInventoryUrl] = useState(org.inventory_url ?? "");
  const [phone, setPhone] = useState(org.phone ?? "");
  const [email, setEmail] = useState(org.email ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found: Record<string, string> = {};
    if (website.trim() && (!URL_RE.test(website.trim()) || !normalizeExternalUrl(website))) found.website = t.auth.proSignup.errors.website;
    if (inventoryUrl.trim() && !normalizeExternalUrl(inventoryUrl)) found.inventoryUrl = t.pro.links.urlInvalid;
    if (phone.trim() && !PHONE_RE.test(phone.trim())) found.phone = t.auth.errors.phone;
    if (email.trim() && !EMAIL_RE.test(email.trim())) found.email = t.auth.errors.email;
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const { error } = await getSupabase()!
      .from("organizations")
      .update({
        description: description.trim() || null,
        services,
        website: normalizeExternalUrl(website),
        inventory_url: normalizeExternalUrl(inventoryUrl),
        phone: phone.trim() || null,
        email: email.trim().toLowerCase() || null,
      })
      .eq("id", org.id);
    setBusy(false);
    if (error) setStatus({ tone: "error", text: t.auth.errors.generic });
    else {
      setStatus({ tone: "success", text: t.dash.settings.saved });
      onSaved();
    }
  }

  return (
    <Panel title={e.profile}>
      <form noValidate onSubmit={submit} className="space-y-5">
        {status && <Notice tone={status.tone}>{status.text}</Notice>}
        <div>
          <label htmlFor="org-description" className="mb-1.5 block text-[13.5px] font-semibold text-ink">
            {e.description} <span className="font-normal text-muted">({t.auth.fields.optional})</span>
          </label>
          <textarea id="org-description" rows={5} maxLength={2000} value={description} onChange={(ev) => setDescription(ev.target.value)} className="field resize-y" />
          <p className="mt-1.5 flex justify-between text-[12.5px] text-muted">
            <span>{e.descriptionHint}</span>
            <span className="tabular-nums">{description.length} / 2000</span>
          </p>
        </div>
        <fieldset>
          <legend className="mb-2 text-[13.5px] font-semibold text-ink">{e.services}</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {SERVICES.map((key) => {
              const on = services.includes(key);
              return (
                <label
                  key={key}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[14px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
                    on ? "border-blue bg-blue-soft text-blue-deep" : "border-line text-ink-soft hover:border-line-strong",
                  )}
                >
                  <input type="checkbox" checked={on} onChange={() => setServices(on ? services.filter((s) => s !== key) : [...services, key])} className="h-4 w-4 accent-blue" />
                  {e.serviceLabels[key]}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.auth.proSignup.website} optional type="url" value={website} maxLength={300} onChange={(ev) => setWebsite(ev.target.value)} error={errors.website} hint={t.pro.links.websiteHint} />
          <Field label={t.pro.links.inventoryUrl} optional type="url" value={inventoryUrl} maxLength={500} onChange={(ev) => setInventoryUrl(ev.target.value)} error={errors.inventoryUrl} hint={t.pro.links.inventoryUrlHint} />
          <Field label={t.auth.proSignup.bizPhone} optional type="tel" value={phone} maxLength={20} onChange={(ev) => setPhone(ev.target.value)} error={errors.phone} />
          <Field label={t.auth.proSignup.bizEmail} optional type="email" value={email} maxLength={200} onChange={(ev) => setEmail(ev.target.value)} error={errors.email} />
        </div>
        <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary"><span>{t.dash.settings.save}</span></button>
      </form>
    </Panel>
  );
}

function IdentityPanel({ org }: { org: Organization }) {
  const t = useLanguage().t;
  const e = t.pro.establishment;
  const ps = t.auth.proSignup;
  const rows: [string, string | null][] = [
    [ps.kind, ps.kinds[org.kind as keyof typeof ps.kinds] ?? org.kind],
    [ps.commercialName, org.commercial_name],
    [ps.legalName, org.legal_name],
    [ps.neq, org.neq],
    [ps.dealerPermit, org.dealer_permit],
  ];
  return (
    <Panel title={e.identity}>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-line/70 py-2 text-[14px]">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-medium text-ink">{v || "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
        {e.identityNote}{" "}
        <Link href="/contact" className="font-semibold text-blue hover:text-blue-deep">{e.contactAutiva}</Link>
      </p>
    </Panel>
  );
}

function HoursEditor({ value, onChange }: { value: Hours; onChange: (v: Hours) => void }) {
  const e = useLanguage().t.pro.establishment;
  return (
    <fieldset>
      <legend className="mb-2 text-[13.5px] font-semibold text-ink">{e.hours}</legend>
      <div className="divide-y divide-line rounded-xl border border-line">
        {DAYS.map((day) => {
          const slot = value[day];
          return (
            <div key={day} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <label className="flex w-36 cursor-pointer items-center gap-2 text-[14px] text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(slot)}
                  onChange={(ev) => {
                    const next = { ...value };
                    if (ev.target.checked) next[day] = ["09:00", "17:00"];
                    else delete next[day];
                    onChange(next);
                  }}
                  className="h-4 w-4 accent-blue"
                />
                {e.days[day]}
              </label>
              {slot ? (
                <div className="flex items-center gap-2 text-[14px]">
                  <input type="time" aria-label={`${e.days[day]} ${e.opens}`} value={slot[0]} onChange={(ev) => onChange({ ...value, [day]: [ev.target.value, slot[1]] })} className="field !w-auto !py-1.5" />
                  <span className="text-muted">–</span>
                  <input type="time" aria-label={`${e.days[day]} ${e.closes}`} value={slot[1]} onChange={(ev) => onChange({ ...value, [day]: [slot[0], ev.target.value] })} className="field !w-auto !py-1.5" />
                </div>
              ) : (
                <span className="text-[13.5px] text-muted">{e.closed}</span>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

function EstablishmentForm({ est, canDelete, onSaved }: { est: Establishment; canDelete: boolean; onSaved: () => void }) {
  const t = useLanguage().t;
  const e = t.pro.establishment;
  const ps = t.auth.proSignup;
  const [form, setForm] = useState({
    name: est.name,
    address: est.address ?? "",
    postal_code: est.postal_code ?? "",
    city: est.city ?? "",
    province: est.province,
    phone: est.phone ?? "",
    email: est.email ?? "",
  });
  const [hours, setHours] = useState<Hours>(est.hours ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found: Record<string, string> = {};
    if (!form.name.trim()) found.name = t.auth.errors.required;
    if (form.postal_code.trim() && !POSTAL_RE.test(form.postal_code.trim())) found.postal_code = ps.errors.postal;
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) found.phone = t.auth.errors.phone;
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) found.email = t.auth.errors.email;
    for (const slot of Object.values(hours)) if (slot && slot[0] >= slot[1]) found.hours = e.hoursInvalid;
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const { error } = await getSupabase()!
      .from("establishments")
      .update({
        name: form.name.trim(),
        address: form.address.trim() || null,
        postal_code: form.postal_code.trim().toUpperCase() || null,
        city: form.city.trim() || null,
        province: form.province,
        phone: form.phone.trim() || null,
        email: form.email.trim().toLowerCase() || null,
        hours,
      })
      .eq("id", est.id);
    setBusy(false);
    if (error) setStatus({ tone: "error", text: t.auth.errors.generic });
    else {
      setStatus({ tone: "success", text: t.dash.settings.saved });
      onSaved();
    }
  }

  async function remove() {
    if (!window.confirm(e.deleteConfirm)) return;
    const { error } = await getSupabase()!.from("establishments").delete().eq("id", est.id);
    if (error) setStatus({ tone: "error", text: t.auth.errors.generic });
    else onSaved();
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4 rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-[1rem] font-bold text-ink">{est.name}</h3>
        {est.is_main && <span className="rounded-full bg-blue-soft px-2.5 py-0.5 text-[12px] font-semibold text-blue-deep">{e.main}</span>}
      </div>
      {status && <Notice tone={status.tone}>{status.text}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={e.name} value={form.name} maxLength={160} onChange={(ev) => set("name", ev.target.value)} error={errors.name} />
        <Field label={ps.address} optional value={form.address} maxLength={300} onChange={(ev) => set("address", ev.target.value)} />
        <Field label={ps.postalCode} optional value={form.postal_code} maxLength={7} onChange={(ev) => set("postal_code", ev.target.value.toUpperCase())} error={errors.postal_code} />
        <Field label={ps.city} optional value={form.city} maxLength={120} onChange={(ev) => set("city", ev.target.value)} />
        <div>
          <label htmlFor={`prov-${est.id}`} className="mb-1.5 block text-[13.5px] font-semibold text-ink">{ps.province}</label>
          <select id={`prov-${est.id}`} value={form.province} onChange={(ev) => set("province", ev.target.value)} className="field">
            {PROVINCES.map((p) => <option key={p} value={p}>{ps.provinces[p]}</option>)}
          </select>
        </div>
        <Field label={e.phone} optional type="tel" value={form.phone} maxLength={20} onChange={(ev) => set("phone", ev.target.value)} error={errors.phone} />
        <Field label={e.email} optional type="email" value={form.email} maxLength={200} onChange={(ev) => set("email", ev.target.value)} error={errors.email} />
      </div>
      <HoursEditor value={hours} onChange={setHours} />
      {errors.hours && <p className="text-[13px] font-medium text-red-600">{errors.hours}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary"><span>{t.dash.settings.save}</span></button>
        {canDelete && (
          <button type="button" onClick={remove} className="btn-secondary !text-red-700">
            <IconTrash className="h-4 w-4" />
            {e.delete}
          </button>
        )}
      </div>
    </form>
  );
}

function AddEstablishment({ orgId, disabled, onAdded }: { orgId: string; disabled: boolean; onAdded: () => void }) {
  const e = useLanguage().t.pro.establishment;
  const [busy, setBusy] = useState(false);
  async function add() {
    setBusy(true);
    const { error } = await getSupabase()!.from("establishments").insert({ organization_id: orgId, name: e.newName });
    setBusy(false);
    if (!error) onAdded();
  }
  return (
    <button type="button" onClick={add} disabled={disabled || busy} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-60">
      <IconPlus className="h-4 w-4" />
      {e.add}
    </button>
  );
}

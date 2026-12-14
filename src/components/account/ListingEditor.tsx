"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Field, FieldError, Notice } from "@/components/auth/AuthUi";
import { IconCheck, IconChevron } from "@/components/icons";
import { formatters } from "@/components/search/activeFilters";
import { MAKES } from "@/data/makes";
import { MODELS_BY_MAKE } from "@/data/models";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  listingTitle,
  missingFields,
  withSignedUrls,
  type Listing,
  type ListingPhoto,
} from "@/lib/account/listings";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { featureLabel, listingFeatureOptions } from "@/lib/features";
import { cn } from "@/lib/utils";
import { PageHead } from "./AccountShell";
import { PhotoManager } from "./PhotoManager";
import { StatusBadge } from "./ListingsDash";

const BODY = ["Berline", "VUS", "Compacte", "Coupé", "Familiale", "Cabriolet", "Sportive", "Pick-up", "Minifourgonnette"] as const;
const FUEL = ["Essence", "Diesel", "Hybride", "Électrique"] as const;
const GEARBOX = ["Automatique", "Manuelle"] as const;
const DRIVE = ["Traction avant", "Propulsion", "Intégral", "4x4"] as const;
const COLORS = ["Blanc", "Noir", "Gris", "Argent", "Bleu", "Rouge", "Bordeaux", "Vert", "Beige", "Brun", "Or", "Jaune", "Orange", "Violet", "Rose", "Autre"] as const;
const CONDITIONS = ["excellent", "good", "fair", "needs_work"] as const;
const ACCIDENTS = ["none", "minor", "major", "unknown"] as const;
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const POSTAL_RE = /^[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]$/i;

type Form = {
  vin: string; year: string; make: string; model: string; trim_level: string; body_type: string;
  mileage_km: string; engine: string; transmission: string; drivetrain: string; power_hp: string;
  fuel: string; exterior_color: string; interior_color: string; features: string[];
  condition: string; accident_history: string; warranty: string; maintenance_notes: string;
  price: string; description: string; sale_terms: string; city: string; postal_code: string;
};

const EMPTY: Form = {
  vin: "", year: "", make: "", model: "", trim_level: "", body_type: "",
  mileage_km: "", engine: "", transmission: "", drivetrain: "", power_hp: "",
  fuel: "", exterior_color: "", interior_color: "", features: [],
  condition: "", accident_history: "", warranty: "", maintenance_notes: "",
  price: "", description: "", sale_terms: "", city: "", postal_code: "",
};

function fromListing(l: Listing): Form {
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  return {
    vin: s(l.vin), year: s(l.year), make: s(l.make), model: s(l.model), trim_level: s(l.trim_level),
    body_type: s(l.body_type), mileage_km: s(l.mileage_km), engine: s(l.engine), transmission: s(l.transmission),
    drivetrain: s(l.drivetrain), power_hp: s(l.power_hp), fuel: s(l.fuel), exterior_color: s(l.exterior_color),
    interior_color: s(l.interior_color), features: l.features ?? [], condition: s(l.condition),
    accident_history: s(l.accident_history), warranty: s(l.warranty), maintenance_notes: s(l.maintenance_notes),
    price: s(l.price), description: s(l.description), sale_terms: s(l.sale_terms), city: s(l.city),
    postal_code: s(l.postal_code),
  };
}

function toRow(f: Form) {
  const text = (v: string) => (v.trim() ? v.trim() : null);
  const int = (v: string) => (v.trim() ? Math.round(Number(v.replace(/\s/g, ""))) : null);
  return {
    vin: text(f.vin)?.toUpperCase() ?? null, year: int(f.year), make: text(f.make), model: text(f.model),
    trim_level: text(f.trim_level), body_type: text(f.body_type), mileage_km: int(f.mileage_km),
    engine: text(f.engine), transmission: text(f.transmission), drivetrain: text(f.drivetrain),
    power_hp: int(f.power_hp), fuel: text(f.fuel), exterior_color: text(f.exterior_color),
    interior_color: text(f.interior_color), features: f.features, condition: text(f.condition),
    accident_history: text(f.accident_history), warranty: text(f.warranty),
    maintenance_notes: text(f.maintenance_notes), price: int(f.price), description: text(f.description),
    sale_terms: text(f.sale_terms), city: text(f.city), postal_code: text(f.postal_code)?.toUpperCase() ?? null,
  };
}

type Errors = Partial<Record<keyof Form | "photos", string>>;

export function ListingEditor() {
  const { t, locale } = useLanguage();
  const e = t.dash.editor;
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const idParam = params.get("id");
  const [id, setId] = useState<string | null>(idParam);
  const [loaded, setLoaded] = useState(!idParam);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [status, setStatus] = useState<Listing["status"]>("draft");
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(idParam ? 5 : 0);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!idParam) return;
    let alive = true;
    const supabase = getSupabase()!;
    Promise.all([
      supabase.from("listings").select("*").eq("id", idParam).maybeSingle(),
      supabase.from("listing_photos").select("id, listing_id, path, position").eq("listing_id", idParam).order("position"),
    ]).then(async ([listing, rows]) => {
      if (!alive) return;
      if (!listing.data) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      setForm(fromListing(listing.data as Listing));
      setStatus((listing.data as Listing).status);
      const signed = await withSignedUrls((rows.data ?? []) as ListingPhoto[]);
      if (!alive) return;
      setPhotos(signed);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [idParam]);

  const steps = [e.steps.identity, e.steps.specs, e.steps.condition, e.steps.price, e.steps.photos, e.steps.review];

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate(index: number): Errors {
    const out: Errors = {};
    const req = t.auth.errors.required;
    if (index === 0) {
      if (form.vin.trim() && !VIN_RE.test(form.vin.trim().toUpperCase())) out.vin = e.errors.vin;
      if (!form.year) out.year = req;
      if (!form.make) out.make = req;
      if (!form.model.trim()) out.model = req;
    }
    if (index === 1) {
      const km = Number(form.mileage_km.replace(/\s/g, ""));
      if (!form.mileage_km.trim()) out.mileage_km = req;
      else if (!Number.isFinite(km) || km < 0 || km > 2000000) out.mileage_km = e.errors.mileage;
      if (form.power_hp.trim()) {
        const hp = Number(form.power_hp);
        if (!Number.isFinite(hp) || hp < 20 || hp > 2500) out.power_hp = e.errors.power;
      }
    }
    if (index === 3) {
      const price = Number(form.price.replace(/\s/g, ""));
      if (!form.price.trim()) out.price = req;
      else if (!Number.isFinite(price) || price < 1 || price > 5000000) out.price = t.dash.listings.priceInvalid;
      if (form.description.trim().length < 20) out.description = e.errors.description;
      if (!form.city.trim()) out.city = req;
      if (form.postal_code.trim() && !POSTAL_RE.test(form.postal_code.trim())) out.postal_code = e.errors.postal;
    }
    return out;
  }

  /** Enregistre (crée le brouillon au premier enregistrement). */
  async function persist(): Promise<string | null> {
    const supabase = getSupabase();
    if (!supabase) return null;
    const row = toRow(form);
    if (!id) {
      const { data, error } = await supabase.from("listings").insert(row).select("id, status").single();
      if (error || !data) {
        setNotice({ tone: "error", text: t.auth.errors.generic });
        return null;
      }
      setId(data.id as string);
      router.replace(`/compte/annonces/editer?id=${data.id}`, { scroll: false });
      return data.id as string;
    }
    const { data, error } = await supabase.from("listings").update(row).eq("id", id).select("status").single();
    if (error) {
      setNotice({ tone: "error", text: t.auth.errors.generic });
      return null;
    }
    setStatus(data.status as Listing["status"]);
    return id;
  }

  async function next() {
    const found = validate(step);
    setErrors(found);
    setNotice(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const saved = await persist();
    setBusy(false);
    if (!saved) return;
    const target = Math.min(step + 1, steps.length - 1);
    setStep(target);
    setReached((r) => Math.max(r, target));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveDraft() {
    const found = step === 0 ? validate(0) : {};
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const saved = await persist();
    setBusy(false);
    if (saved) setNotice({ tone: "success", text: e.draftSaved });
  }

  async function submit() {
    // Toutes les étapes doivent être valides avant la soumission.
    for (const index of [0, 1, 3]) {
      const found = validate(index);
      if (Object.keys(found).length) {
        setErrors(found);
        setStep(index);
        setNotice({ tone: "error", text: e.fixStep.replace("{step}", steps[index]) });
        return;
      }
    }
    if (photos.length === 0) {
      setStep(4);
      setNotice({ tone: "error", text: e.errors.photos });
      return;
    }
    setBusy(true);
    const saved = await persist();
    if (!saved) {
      setBusy(false);
      return;
    }
    if (["draft", "paused", "archived"].includes(status)) {
      const { error } = await getSupabase()!.from("listings").update({ status: "pending" }).eq("id", saved);
      if (error) {
        setBusy(false);
        const missing = missingFields(error.message);
        const l = t.dash.listings;
        setNotice({
          tone: "error",
          text: missing.length
            ? l.incomplete.replace("{fields}", missing.map((f) => l.fields[f as keyof typeof l.fields] ?? f).join(", "))
            : t.auth.errors.generic,
        });
        return;
      }
    }
    setBusy(false);
    router.push("/compte/annonces");
  }

  if (!loaded) return <p className="text-[14px] text-muted">{t.dash.loading}</p>;
  if (notFound) {
    return (
      <Notice>
        {e.notFound}{" "}
        <Link href="/compte/annonces" className="font-semibold underline">
          {t.dash.nav.listings}
        </Link>
      </Notice>
    );
  }

  const title = id ? listingTitle(toRow(form), t.dash.listings.untitled) : e.newTitle;

  return (
    <>
      <PageHead
        title={title}
        subtitle={id ? <StatusBadge status={status} /> : e.subtitle}
        action={
          <Link href="/compte/annonces" className="btn-secondary">
            {e.back}
          </Link>
        }
      />

      {/* Étapes */}
      <ol className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {steps.map((label, i) => {
          const reachable = i <= reached;
          return (
            <li key={label} className="shrink-0">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors",
                  i === step
                    ? "border-blue bg-blue text-white"
                    : reachable
                      ? "border-line bg-white text-ink-soft hover:border-blue/40"
                      : "border-line bg-paper text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[11px]",
                    i === step ? "bg-white/20" : i < reached ? "bg-emerald-50 text-emerald-700" : "bg-paper-deep",
                  )}
                >
                  {i < reached && i !== step ? <IconCheck className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>

      {notice && (
        <div className="mb-5">
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-white p-5 sm:p-7">
        {step === 0 && (
          <Grid>
            <Field label={e.vin} optional value={form.vin} maxLength={17} onChange={(ev) => set("vin", ev.target.value.toUpperCase())} error={errors.vin} hint={e.vinHint} autoComplete="off" className="sm:col-span-2" />
            <Select label={e.year} value={form.year} onChange={(v) => set("year", v)} error={errors.year} options={yearOptions()} placeholder={e.choose} />
            <Select label={e.make} value={form.make} onChange={(v) => set("make", v)} error={errors.make} options={MAKES.map((m) => [m, m])} placeholder={e.choose} />
            <div>
              <Field label={e.model} value={form.model} maxLength={80} onChange={(ev) => set("model", ev.target.value)} error={errors.model} list="model-options" autoComplete="off" />
              <datalist id="model-options">
                {(MODELS_BY_MAKE[form.make] ?? []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <Field label={e.trim} optional value={form.trim_level} maxLength={80} onChange={(ev) => set("trim_level", ev.target.value)} />
            <Select label={e.body} optional value={form.body_type} onChange={(v) => set("body_type", v)} options={BODY.map((b) => [b, t.values.bodyType[b]])} placeholder={e.choose} />
          </Grid>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <Grid>
              <Field label={e.mileage} inputMode="numeric" value={form.mileage_km} onChange={(ev) => set("mileage_km", ev.target.value.replace(/[^\d\s]/g, ""))} error={errors.mileage_km} />
              <Field label={e.engine} optional value={form.engine} maxLength={80} onChange={(ev) => set("engine", ev.target.value)} hint={e.engineHint} />
              <Select label={e.transmission} optional value={form.transmission} onChange={(v) => set("transmission", v)} options={GEARBOX.map((g) => [g, t.values.transmission[g]])} placeholder={e.choose} />
              <Select label={e.drivetrain} optional value={form.drivetrain} onChange={(v) => set("drivetrain", v)} options={DRIVE.map((d) => [d, t.values.drivetrain[d]])} placeholder={e.choose} />
              <Field label={e.power} optional inputMode="numeric" value={form.power_hp} onChange={(ev) => set("power_hp", ev.target.value.replace(/\D/g, ""))} error={errors.power_hp} />
              <Select label={e.fuel} optional value={form.fuel} onChange={(v) => set("fuel", v)} options={FUEL.map((f) => [f, t.values.fuel[f]])} placeholder={e.choose} />
              <Select label={e.exteriorColor} optional value={form.exterior_color} onChange={(v) => set("exterior_color", v)} options={COLORS.map((c) => [c, t.search.panel.colors[c]])} placeholder={e.choose} />
              <Select label={e.interiorColor} optional value={form.interior_color} onChange={(v) => set("interior_color", v)} options={COLORS.map((c) => [c, t.search.panel.colors[c]])} placeholder={e.choose} />
            </Grid>
            <fieldset>
              <legend className="mb-3 text-[13.5px] font-semibold text-ink">
                {e.features} <span className="font-normal text-muted">({t.auth.fields.optional})</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {listingFeatureOptions(locale).map((f) => {
                  const on = form.features.includes(f.key);
                  return (
                    <label
                      key={f.key}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[14px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
                        on ? "border-blue bg-blue-soft text-blue-deep" : "border-line text-ink-soft hover:border-line-strong",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          set("features", on ? form.features.filter((k) => k !== f.key) : [...form.features, f.key])
                        }
                        className="h-4 w-4 accent-blue"
                      />
                      {f.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <fieldset>
              <legend className="mb-3 text-[13.5px] font-semibold text-ink">
                {e.condition} <span className="font-normal text-muted">({t.auth.fields.optional})</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {CONDITIONS.map((c) => (
                  <label
                    key={c}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
                      form.condition === c ? "border-blue bg-blue-soft" : "border-line hover:border-line-strong",
                    )}
                  >
                    <input type="radio" name="condition" value={c} checked={form.condition === c} onChange={() => set("condition", c)} className="sr-only" />
                    <span className="text-[14.5px] font-semibold text-ink">{e.conditions[c]}</span>
                    <span className="mt-0.5 text-[13px] text-muted">{e.conditionHints[c]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Grid>
              <Select label={e.accidents} optional value={form.accident_history} onChange={(v) => set("accident_history", v)} options={ACCIDENTS.map((a) => [a, e.accidentOptions[a]])} placeholder={e.choose} />
              <Field label={e.warranty} optional value={form.warranty} maxLength={300} onChange={(ev) => set("warranty", ev.target.value)} hint={e.warrantyHint} />
            </Grid>
            <TextArea label={e.maintenance} optional value={form.maintenance_notes} max={2000} onChange={(v) => set("maintenance_notes", v)} hint={e.maintenanceHint} />
            <p className="text-[12.5px] text-muted">{e.declaredNote}</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <Grid>
              <Field label={e.price} inputMode="numeric" value={form.price} onChange={(ev) => set("price", ev.target.value.replace(/[^\d\s]/g, ""))} error={errors.price} hint={e.priceHint} />
              <div />
              <Field label={e.city} value={form.city} maxLength={120} onChange={(ev) => set("city", ev.target.value)} error={errors.city} autoComplete="address-level2" />
              <Field label={e.postal} optional value={form.postal_code} maxLength={7} onChange={(ev) => set("postal_code", ev.target.value.toUpperCase())} error={errors.postal_code} autoComplete="postal-code" />
            </Grid>
            <TextArea label={e.description} value={form.description} max={5000} rows={7} onChange={(v) => set("description", v)} error={errors.description} hint={e.descriptionHint} />
            <TextArea label={e.saleTerms} optional value={form.sale_terms} max={1000} onChange={(v) => set("sale_terms", v)} hint={e.saleTermsHint} />
          </div>
        )}

        {step === 4 && id && auth.user && (
          <PhotoManager ownerId={auth.user.id} listingId={id} photos={photos} onChange={setPhotos} />
        )}

        {step === 5 && <Review form={form} photos={photos} goTo={setStep} status={status} />}

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className="btn-secondary">
              <IconChevron className="h-4 w-4 rotate-180" />
              {e.previous}
            </button>
          )}
          <span className="hidden flex-1 sm:block" />
          <button type="button" onClick={saveDraft} disabled={busy} className="btn-secondary">
            {e.saveDraft}
          </button>
          {step < steps.length - 1 ? (
            <button type="button" onClick={next} disabled={busy} aria-busy={busy || undefined} className="btn-primary">
              <span>{e.next}</span>
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={busy} aria-busy={busy || undefined} className="btn-primary">
              <span>{status === "pending" ? e.saveChanges : e.submit}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}

function yearOptions(): [string, string][] {
  const max = new Date().getFullYear() + 1;
  return Array.from({ length: max - 1950 + 1 }, (_, i) => String(max - i)).map((y) => [y, y]);
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

function Select({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly (readonly [string, string])[];
  placeholder: string;
  error?: string;
  optional?: boolean;
}) {
  const t = useLanguage().t;
  const id = `sel-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">({t.auth.fields.optional})</span>}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn("field", error && "border-red-400")}
      >
        <option value="">{placeholder}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <FieldError message={error} />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  max,
  rows = 4,
  hint,
  error,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  rows?: number;
  hint?: string;
  error?: string;
  optional?: boolean;
}) {
  const t = useLanguage().t;
  const id = `ta-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">({t.auth.fields.optional})</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn("field resize-y", error && "border-red-400")}
      />
      <div className="mt-1.5 flex justify-between gap-3 text-[12.5px]">
        <span className={error ? "font-medium text-red-600" : "text-muted"}>{error ?? hint}</span>
        <span className="shrink-0 text-muted tabular-nums">
          {value.length} / {max}
        </span>
      </div>
    </div>
  );
}

function Review({
  form,
  photos,
  goTo,
  status,
}: {
  form: Form;
  photos: ListingPhoto[];
  goTo: (step: number) => void;
  status: Listing["status"];
}) {
  const { t, locale } = useLanguage();
  const e = t.dash.editor;
  const fmt = formatters(locale);
  const row = toRow(form);
  const specs: [string, string | null][] = [
    [e.year, row.year ? String(row.year) : null],
    [e.mileage, row.mileage_km != null ? `${fmt.number.format(row.mileage_km)} km` : null],
    [e.body, row.body_type ? t.values.bodyType[row.body_type as (typeof BODY)[number]] : null],
    [e.fuel, row.fuel ? t.values.fuel[row.fuel as (typeof FUEL)[number]] : null],
    [e.transmission, row.transmission ? t.values.transmission[row.transmission as (typeof GEARBOX)[number]] : null],
    [e.drivetrain, row.drivetrain ? t.values.drivetrain[row.drivetrain as (typeof DRIVE)[number]] : null],
    [e.engine, row.engine],
    [e.power, row.power_hp ? `${row.power_hp} hp` : null],
    [e.exteriorColor, row.exterior_color ? t.search.panel.colors[row.exterior_color as (typeof COLORS)[number]] : null],
    [e.interiorColor, row.interior_color ? t.search.panel.colors[row.interior_color as (typeof COLORS)[number]] : null],
    [e.vin, row.vin],
    [e.condition, row.condition ? e.conditions[row.condition as (typeof CONDITIONS)[number]] : null],
    [e.accidents, row.accident_history ? e.accidentOptions[row.accident_history as (typeof ACCIDENTS)[number]] : null],
    [e.warranty, row.warranty],
  ];

  return (
    <div className="space-y-6">
      <p className="text-[14px] text-muted">{e.reviewIntro}</p>
      {(status === "online" || status === "paused") && <Notice tone="info">{e.onlineNote}</Notice>}
      <article className="overflow-hidden rounded-2xl border border-line">
        <div className="grid gap-0 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="aspect-[4/3] bg-paper-deep">
            {photos[0]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos[0].url} alt="" className="h-full w-full object-cover" />
            ) : (
              <button type="button" onClick={() => goTo(4)} className="flex h-full w-full items-center justify-center text-[14px] font-semibold text-blue">
                {e.photos.add}
              </button>
            )}
          </div>
          <div className="p-5">
            <h2 className="font-display text-[1.3rem] font-bold text-ink">
              {listingTitle(row, t.dash.listings.untitled)}
            </h2>
            <p className="mt-1 text-[1.4rem] font-bold text-blue-deep tabular-nums">
              {row.price ? fmt.money.format(row.price) : t.dash.listings.noPrice}
            </p>
            <p className="mt-1 text-[13.5px] text-muted">{[row.city, row.postal_code].filter(Boolean).join(" · ")}</p>
            {photos.length > 1 && (
              <p className="mt-3 text-[13px] text-muted">{t.dash.listings.photos.replace("{n}", String(photos.length))}</p>
            )}
          </div>
        </div>
        <div className="space-y-5 border-t border-line p-5">
          <ReviewBlock title={e.steps.specs} onEdit={() => goTo(1)}>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {specs
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-line/70 py-1.5 text-[14px]">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-right font-medium text-ink">{v}</dd>
                  </div>
                ))}
            </dl>
          </ReviewBlock>
          {row.features.length > 0 && (
            <ReviewBlock title={e.features} onEdit={() => goTo(1)}>
              <ul className="flex flex-wrap gap-2">
                {row.features.map((k) => (
                  <li key={k} className="rounded-full bg-paper px-3 py-1 text-[13px] text-ink-soft">
                    {featureLabel(k, locale)}
                  </li>
                ))}
              </ul>
            </ReviewBlock>
          )}
          <ReviewBlock title={e.description} onEdit={() => goTo(3)}>
            <p className="text-[14.5px] leading-relaxed whitespace-pre-line text-ink-soft">{row.description ?? "—"}</p>
          </ReviewBlock>
          {(row.sale_terms || row.maintenance_notes) && (
            <ReviewBlock title={e.steps.condition} onEdit={() => goTo(2)}>
              {row.maintenance_notes && <p className="text-[14px] whitespace-pre-line text-ink-soft">{row.maintenance_notes}</p>}
              {row.sale_terms && <p className="mt-2 text-[14px] whitespace-pre-line text-ink-soft">{row.sale_terms}</p>}
            </ReviewBlock>
          )}
        </div>
      </article>
    </div>
  );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  const e = useLanguage().t.dash.editor;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{title}</h3>
        <button type="button" onClick={onEdit} className="text-[13px] font-semibold text-blue hover:text-blue-deep">
          {e.modify}
        </button>
      </div>
      {children}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Field, FieldError, Notice } from "@/components/auth/AuthUi";
import { IconCheck, IconChevron } from "@/components/icons";
import { ListingPreview, type PreviewData } from "@/components/sell/ListingPreview";
import { MAKES } from "@/data/makes";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  CONTACT_METHODS,
  listingTitle,
  missingFields,
  withSignedUrls,
  type ContactMethod,
  type Listing,
  type ListingPhoto,
} from "@/lib/account/listings";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { listingFeatureOptions } from "@/lib/features";
import { useVehicleOptions } from "@/lib/sell/catalog";
import { VIN_RE, vinCheckDigitOk } from "@/lib/sell/vin";
import { cn } from "@/lib/utils";
import type { SellerType } from "@/types";
import { PageHead } from "./AccountShell";
import { PhotoManager } from "./PhotoManager";
import { withFocus } from "@/lib/photos";
import { normalizeExternalUrl } from "@/lib/externalUrl";
import type { DealerProfile } from "@/data/dealers";
import { StatusBadge } from "./ListingsDash";

const BODY = ["Berline", "VUS", "Compacte", "Coupé", "Familiale", "Cabriolet", "Sportive", "Pick-up", "Minifourgonnette"] as const;
const FUEL = ["Essence", "Diesel", "Hybride", "Électrique"] as const;
const GEARBOX = ["Automatique", "Manuelle"] as const;
const DRIVE = ["Traction avant", "Propulsion", "Intégral", "4x4"] as const;
const COLORS = ["Blanc", "Noir", "Gris", "Argent", "Bleu", "Rouge", "Bordeaux", "Vert", "Beige", "Brun", "Or", "Jaune", "Orange", "Violet", "Rose", "Autre"] as const;
const CONDITIONS = ["excellent", "good", "fair", "needs_work"] as const;
const ACCIDENTS = ["none", "minor", "major", "unknown"] as const;
const TITLES = ["clean", "rebuilt", "salvage"] as const;
const POSTAL_RE = /^[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]$/i;
const CARFAX_RE = /^https:\/\/([a-z0-9-]+\.)*carfax\.(ca|com)(\/|$)/i;

/** Étapes : identification, caractéristiques, condition, photos, prix, aperçu. */
const STEP_KEYS = ["identity", "specs", "condition", "photos", "price", "review"] as const;
const PHOTOS = 3;
const PRICE = 4;
const REVIEW = 5;

type Form = {
  vin: string; year: string; make: string; model: string; trim_level: string; body_type: string; is_new: boolean;
  mileage_km: string; engine: string; transmission: string; drivetrain: string; power_hp: string; cylinders: string;
  fuel: string; exterior_color: string; interior_color: string; doors: string; seats: string; features: string[];
  condition: string; accident_history: string; title_status: string; warranty: string; maintenance_notes: string;
  carfax_url: string; price: string; price_negotiable: boolean; description: string; sale_terms: string;
  city: string; postal_code: string; contact_methods: ContactMethod[];
  stock_number: string; establishment_id: string; certified: boolean; source_url: string;
};

/** Annonce d'entreprise (Autiva Business) : champs propres aux professionnels. */
export type BusinessContext = {
  orgId: string;
  name: string;
  kind: string;
  establishments: { id: string; name: string }[];
  /** Profil public (aperçu de la section concessionnaire) */
  profile?: DealerProfile;
};

const EMPTY: Form = {
  vin: "", year: "", make: "", model: "", trim_level: "", body_type: "", is_new: false,
  mileage_km: "", engine: "", transmission: "", drivetrain: "", power_hp: "", cylinders: "",
  fuel: "", exterior_color: "", interior_color: "", doors: "", seats: "", features: [],
  condition: "", accident_history: "", title_status: "", warranty: "", maintenance_notes: "",
  carfax_url: "", price: "", price_negotiable: false, description: "", sale_terms: "",
  city: "", postal_code: "", contact_methods: ["email"],
  stock_number: "", establishment_id: "", certified: false, source_url: "",
};

function fromListing(l: Listing): Form {
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  return {
    vin: s(l.vin), year: s(l.year), make: s(l.make), model: s(l.model), trim_level: s(l.trim_level),
    body_type: s(l.body_type), is_new: Boolean(l.is_new), mileage_km: s(l.mileage_km), engine: s(l.engine),
    transmission: s(l.transmission), drivetrain: s(l.drivetrain), power_hp: s(l.power_hp), cylinders: s(l.cylinders),
    fuel: s(l.fuel), exterior_color: s(l.exterior_color), interior_color: s(l.interior_color), doors: s(l.doors),
    seats: s(l.seats), features: l.features ?? [], condition: s(l.condition), accident_history: s(l.accident_history),
    title_status: s(l.title_status), warranty: s(l.warranty), maintenance_notes: s(l.maintenance_notes),
    carfax_url: s(l.carfax_url), price: s(l.price), price_negotiable: Boolean(l.price_negotiable),
    description: s(l.description), sale_terms: s(l.sale_terms), city: s(l.city), postal_code: s(l.postal_code),
    contact_methods: l.contact_methods?.length ? l.contact_methods : ["email"],
    stock_number: s(l.stock_number), establishment_id: s(l.establishment_id), certified: Boolean(l.certified),
    source_url: s(l.source_url),
  };
}

/** Ligne enregistrée : les champs masqués pour ce type de véhicule sont vidés. */
function toRow(f: Form) {
  const text = (v: string) => (v.trim() ? v.trim() : null);
  const int = (v: string) => (v.trim() ? Math.round(Number(v.replace(/\s/g, ""))) : null);
  const used = !f.is_new;
  const electric = f.fuel === "Électrique";
  return {
    vin: text(f.vin)?.toUpperCase() ?? null, year: int(f.year), make: text(f.make), model: text(f.model),
    trim_level: text(f.trim_level), body_type: text(f.body_type), is_new: f.is_new, mileage_km: int(f.mileage_km),
    engine: text(f.engine), transmission: text(f.transmission), drivetrain: text(f.drivetrain),
    power_hp: int(f.power_hp), cylinders: electric ? null : int(f.cylinders), fuel: text(f.fuel),
    exterior_color: text(f.exterior_color), interior_color: text(f.interior_color), doors: int(f.doors),
    seats: int(f.seats), features: f.features,
    condition: used ? text(f.condition) : null,
    accident_history: used ? text(f.accident_history) : null,
    title_status: used ? text(f.title_status) : null,
    maintenance_notes: used ? text(f.maintenance_notes) : null,
    carfax_url: used ? text(f.carfax_url) : null,
    warranty: text(f.warranty), price: int(f.price), price_negotiable: f.price_negotiable,
    description: text(f.description), sale_terms: text(f.sale_terms), city: text(f.city),
    postal_code: text(f.postal_code)?.toUpperCase() ?? null, contact_methods: f.contact_methods,
  };
}

type Errors = Partial<Record<Exclude<keyof Form, "certified" | "is_new" | "price_negotiable"> | "photos", string>>;

/** Champs réservés aux annonces d'entreprise. */
function businessRow(f: Form) {
  return {
    stock_number: f.stock_number.trim() || null,
    establishment_id: f.establishment_id || null,
    certified: f.is_new ? false : f.certified,
    source_url: normalizeExternalUrl(f.source_url),
  };
}

export function ListingEditor({
  business,
  editorPath,
}: {
  business?: BusinessContext;
  /** Adresse du formulaire (par défaut, celle de l'espace du compte). */
  editorPath?: string;
} = {}) {
  const { t } = useLanguage();
  const e = t.dash.editor;
  const base = business ? "/pro/inventaire" : "/compte/annonces";
  const path = editorPath ?? `${base}/editer`;
  const orgScope = business?.orgId ?? null;
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const idParam = params.get("id");
  const [id, setId] = useState<string | null>(idParam);
  const [loaded, setLoaded] = useState(!idParam);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [status, setStatus] = useState<Listing["status"]>("draft");
  const [returned, setReturned] = useState<string | null>(null);
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(idParam ? REVIEW : 0);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: ReactNode } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"submitted" | "saved" | null>(null);
  const [resume, setResume] = useState(Boolean(idParam));
  const options = useVehicleOptions(form.make, form.model);

  useEffect(() => {
    if (!idParam) return;
    let alive = true;
    const supabase = getSupabase()!;
    Promise.all([
      supabase.from("listings").select("*").eq("id", idParam).maybeSingle(),
      supabase.from("listing_photos").select("id, listing_id, path, position, focus_x, focus_y").eq("listing_id", idParam).order("position"),
    ]).then(async ([listing, rows]) => {
      if (!alive) return;
      // Une annonce d'entreprise ne s'ouvre que dans son inventaire, et inversement.
      const owner = (listing.data as Listing | null)?.organization_id ?? null;
      if (!listing.data || owner !== orgScope) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      setForm(fromListing(listing.data as Listing));
      setStatus((listing.data as Listing).status);
      setReturned((listing.data as Listing).moderation_note);
      const signed = await withSignedUrls((rows.data ?? []) as ListingPhoto[]);
      if (!alive) return;
      setPhotos(signed);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [idParam, orgScope]);

  const steps = STEP_KEYS.map((k) => e.steps[k]);
  const used = !form.is_new;
  const electric = form.fuel === "Électrique";
  const wantsPhone = form.contact_methods.some((m) => m === "phone" || m === "sms");
  const phoneMissing = !business && wantsPhone && !auth.profile?.phone;
  const verified = business ? true : Boolean(auth.user?.email_confirmed_at);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    clearErrors(key);
  }

  /** Une erreur disparaît dès que le champ concerné est modifié. */
  function clearErrors(...keys: string[]) {
    setErrors((current) => {
      if (!keys.some((k) => k in current)) return current;
      const next = { ...current };
      for (const k of keys) delete next[k as keyof Errors];
      return next;
    });
  }

  function validate(index: number): Errors {
    const out: Errors = {};
    const req = t.auth.errors.required;
    const range = (key: keyof Errors, value: string, min: number, max: number, message: string) => {
      if (!value.trim()) return;
      const n = Number(value);
      if (!Number.isInteger(n) || n < min || n > max) out[key] = message;
    };
    if (index === 0) {
      if (form.vin.trim() && !VIN_RE.test(form.vin.trim().toUpperCase())) out.vin = e.errors.vin;
      if (!form.year) out.year = req;
      if (!form.make) out.make = req;
      if (!form.model.trim()) out.model = req;
      if (!form.body_type) out.body_type = req;
    }
    if (index === 1) {
      const km = Number(form.mileage_km.replace(/\s/g, ""));
      if (!form.mileage_km.trim()) out.mileage_km = req;
      else if (!Number.isFinite(km) || km < 0 || km > 2000000) out.mileage_km = e.errors.mileage;
      if (!form.fuel) out.fuel = req;
      if (!form.transmission) out.transmission = req;
      if (!form.drivetrain) out.drivetrain = req;
      range("power_hp", form.power_hp, 20, 2500, e.errors.power);
      if (!electric) range("cylinders", form.cylinders, 1, 16, e.errors.cylinders);
      range("doors", form.doors, 1, 6, e.errors.doors);
      range("seats", form.seats, 1, 15, e.errors.seats);
    }
    if (index === 2 && used) {
      if (!form.condition) out.condition = req;
      if (!form.accident_history) out.accident_history = req;
      if (!form.title_status) out.title_status = req;
      if (form.carfax_url.trim() && !CARFAX_RE.test(form.carfax_url.trim())) out.carfax_url = e.errors.carfax;
    }
    if (index === PHOTOS && photos.length === 0) out.photos = e.errors.photos;
    if (index === PRICE) {
      const price = Number(form.price.replace(/\s/g, ""));
      if (!form.price.trim()) out.price = req;
      else if (!Number.isFinite(price) || price < 1 || price > 5000000) out.price = t.dash.listings.priceInvalid;
      if (form.description.trim().length < 20) out.description = e.errors.description;
      if (!form.city.trim()) out.city = req;
      if (form.postal_code.trim() && !POSTAL_RE.test(form.postal_code.trim())) out.postal_code = e.errors.postal;
      if (business && form.source_url.trim() && !normalizeExternalUrl(form.source_url)) out.source_url = t.pro.links.urlInvalid;
      if (form.contact_methods.length === 0) out.contact_methods = e.errors.contact;
      else if (phoneMissing) out.contact_methods = e.errors.contactPhone;
    }
    return out;
  }

  /** Enregistre (crée le brouillon au premier enregistrement). */
  async function persist(): Promise<string | null> {
    const supabase = getSupabase();
    if (!supabase) return null;
    const row = business ? { ...toRow(form), ...businessRow(form) } : toRow(form);
    // Numéro de stock déjà utilisé dans l'inventaire (index unique).
    const fail = (code?: string) => {
      if (code === "23505") {
        setErrors({ stock_number: t.pro.inventory.stockTaken });
        setStep(0);
      } else setNotice({ tone: "error", text: t.auth.errors.generic });
      return null;
    };
    if (!id) {
      const insert = business ? { ...row, organization_id: business.orgId } : row;
      const { data, error } = await supabase.from("listings").insert(insert).select("id, status").single();
      if (error || !data) return fail(error?.code);
      setId(data.id as string);
      router.replace(`${path}?id=${data.id}`, { scroll: false });
      return data.id as string;
    }
    const { data, error } = await supabase.from("listings").update(row).eq("id", id).select("status").single();
    if (error) return fail(error.code);
    setStatus(data.status as Listing["status"]);
    return id;
  }

  function goTo(index: number) {
    setStep(index);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function next() {
    const found = validate(step);
    setErrors(found);
    setNotice(found.photos ? { tone: "error", text: found.photos } : null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const saved = await persist();
    setBusy(false);
    if (!saved) return;
    const target = Math.min(step + 1, REVIEW);
    setReached((r) => Math.max(r, target));
    goTo(target);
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

  function submitError(message: string | undefined): ReactNode {
    if (message?.includes("account_unverified")) return e.accountUnverified;
    if (message?.includes("organization_unverified")) return t.pro.locked.copy;
    if (message?.includes("contact_phone_missing")) return e.errors.contactPhone;
    const missing = missingFields(message);
    const l = t.dash.listings;
    return missing.length
      ? l.incomplete.replace("{fields}", missing.map((f) => l.fields[f as keyof typeof l.fields] ?? f).join(", "))
      : t.auth.errors.generic;
  }

  async function submit() {
    // Toutes les étapes doivent être valides avant la publication.
    for (const index of [0, 1, 2, PHOTOS, PRICE]) {
      const found = validate(index);
      if (Object.keys(found).length) {
        setErrors(found);
        goTo(index);
        setNotice({ tone: "error", text: found.photos ?? e.fixStep.replace("{step}", steps[index]) });
        return;
      }
    }
    if (!verified) {
      setNotice({ tone: "error", text: e.accountUnverified });
      return;
    }
    setBusy(true);
    const saved = await persist();
    if (!saved) {
      setBusy(false);
      return;
    }
    let submitted = false;
    if (["draft", "paused", "archived"].includes(status)) {
      const { error } = await getSupabase()!.from("listings").update({ status: "pending" }).eq("id", saved);
      if (error) {
        setBusy(false);
        setNotice({ tone: "error", text: submitError(error.message) });
        return;
      }
      submitted = true;
      setStatus("pending");
    }
    setBusy(false);
    // Confirmation affichée seulement après l'enregistrement réussi.
    setDone(submitted ? "submitted" : "saved");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Reprise : un brouillon s'ouvre à sa première étape incomplète, une
  // annonce déjà soumise s'ouvre sur l'aperçu.
  if (resume && loaded) {
    setResume(false);
    if (!notFound) {
      const first =
        status === "draft" ? ([0, 1, 2, PHOTOS, PRICE].find((i) => Object.keys(validate(i)).length > 0) ?? REVIEW) : REVIEW;
      setStep(first);
      setReached(status === "draft" ? first : REVIEW);
    }
  }

  if (!loaded) return <p className="text-[14px] text-muted">{t.dash.loading}</p>;
  if (notFound) {
    return (
      <Notice>
        {e.notFound}{" "}
        <Link href={base} className="font-semibold underline">
          {business ? t.pro.nav.inventory : t.dash.nav.listings}
        </Link>
      </Notice>
    );
  }

  const row = toRow(form);
  const title = id ? listingTitle(row, t.dash.listings.untitled) : e.newTitle;

  if (done) {
    return (
      <div className="animate-rise mx-auto max-w-xl rounded-3xl border border-line bg-white p-7 text-center sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <IconCheck className="h-7 w-7" strokeWidth={2.6} />
        </span>
        <h1 className="mt-5 font-display text-[1.6rem] leading-tight font-bold text-ink">
          {done === "submitted" ? e.done.submittedTitle : e.done.savedTitle}
        </h1>
        <p className="mt-2 text-[15px] font-semibold text-ink-soft">{listingTitle(row, t.dash.listings.untitled)}</p>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          {done === "submitted" ? e.done.submittedCopy : e.done.savedCopy}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href={base} className="btn-primary">
            {business ? t.pro.nav.inventory : e.done.manage}
          </Link>
          <Link href={business ? `${base}/editer` : "/sell"} className="btn-secondary">
            {e.done.another}
          </Link>
        </div>
      </div>
    );
  }

  const preview: PreviewData = {
    year: row.year, make: row.make, model: row.model, trim: row.trim_level, isNew: row.is_new,
    certified: business ? businessRow(form).certified : false, price: row.price, mileage: row.mileage_km,
    fuel: row.fuel, transmission: row.transmission, bodyType: row.body_type, drivetrain: row.drivetrain,
    powerHp: row.power_hp, exteriorColor: row.exterior_color, interiorColor: row.interior_color,
    doors: row.doors, seats: row.seats, cylinders: row.cylinders, vin: row.vin,
    stockNumber: business ? form.stock_number.trim() || null : null, features: row.features,
    description: row.description, city: row.city, postalCode: row.postal_code,
    images: photos
      .filter((p) => Boolean(p.url))
      .map((p) => withFocus(p.url!, p.focus_x != null && p.focus_y != null ? { x: p.focus_x, y: p.focus_y } : null)),
    sourceUrl: business ? normalizeExternalUrl(form.source_url) : null,
    dealer: business ? (business.profile ?? { name: business.name, verified: false }) : null,
    seller: business
      ? { name: business.name, type: (business.kind === "dealer" ? "Concessionnaire" : "Garage") as SellerType, phone: "" }
      : {
          name: [auth.profile?.first_name, auth.profile?.last_name?.charAt(0)].filter(Boolean).join(" ") + (auth.profile?.last_name ? "." : ""),
          type: "Particulier",
          phone: wantsPhone ? (auth.profile?.phone ?? "") : "",
        },
  };

  return (
    <>
      <PageHead
        title={title}
        subtitle={id ? <StatusBadge status={status} /> : e.subtitle}
        action={
          <Link href={base} className="btn-secondary">
            {business ? t.pro.inventory.back : e.back}
          </Link>
        }
      />

      {returned && status === "draft" && (
        <div className="mb-5">
          <Notice tone="error">{t.dash.listings.returned.replace("{note}", returned)}</Notice>
        </div>
      )}

      <Progress steps={steps} step={step} reached={reached} onSelect={goTo} />

      {notice && (
        <div className="mb-5" role="status">
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-white p-5 sm:p-7">
        <div key={step} className="animate-rise">
          <StepHead index={step} total={steps.length} title={steps[step]} copy={e.stepIntro[STEP_KEYS[step]]} />

          {step === 0 && (
            <div className="space-y-6">
              <ChoiceCards
                legend={e.newOrUsed}
                value={form.is_new ? "new" : "used"}
                onChange={(v) => set("is_new", v === "new")}
                options={[
                  ["used", e.used, e.usedHint],
                  ["new", e.isNew, e.newHint],
                ]}
              />
              <Grid>
                {business && (
                  <>
                    <Field label={t.pro.inventory.stock} optional value={form.stock_number} maxLength={40} onChange={(ev) => set("stock_number", ev.target.value)} error={errors.stock_number} autoComplete="off" />
                    <Select label={t.pro.inventory.establishment} optional value={form.establishment_id} onChange={(v) => set("establishment_id", v)} options={business.establishments.map((x) => [x.id, x.name])} placeholder={e.choose} />
                  </>
                )}
                <div className="sm:col-span-2">
                  <Field
                    label={e.vin}
                    optional
                    value={form.vin}
                    maxLength={17}
                    onChange={(ev) => set("vin", ev.target.value.toUpperCase().replace(/\s/g, ""))}
                    error={errors.vin}
                    hint={
                      VIN_RE.test(form.vin) && !vinCheckDigitOk(form.vin) ? e.vinCheck : `${e.vinHint} ${e.vinDecodeLater}`
                    }
                    autoComplete="off"
                  />
                </div>
                <Select label={e.year} value={form.year} onChange={(v) => set("year", v)} error={errors.year} options={yearOptions()} placeholder={e.choose} />
                <Select
                  label={e.make}
                  value={form.make}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, make: v, model: "", trim_level: "" }));
                    clearErrors("make", "model");
                  }}
                  error={errors.make}
                  options={MAKES.map((m) => [m, m])}
                  placeholder={e.choose}
                />
                <ChoiceOrText
                  label={e.model}
                  value={form.model}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, model: v, trim_level: "" }));
                    clearErrors("model");
                  }}
                  options={options.models}
                  disabled={!form.make}
                  placeholder={form.make ? e.choose : e.chooseMakeFirst}
                  otherLabel={e.otherModel}
                  maxLength={80}
                  error={errors.model}
                />
                <ChoiceOrText
                  label={e.trim}
                  optional
                  value={form.trim_level}
                  onChange={(v) => set("trim_level", v)}
                  options={options.trims}
                  disabled={!form.model}
                  placeholder={form.model ? e.choose : e.chooseModelFirst}
                  otherLabel={e.otherTrim}
                  maxLength={80}
                />
                <Select label={e.body} value={form.body_type} onChange={(v) => set("body_type", v)} error={errors.body_type} options={BODY.map((b) => [b, t.values.bodyType[b]])} placeholder={e.choose} />
              </Grid>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <Grid>
                <Field label={e.mileage} inputMode="numeric" value={form.mileage_km} onChange={(ev) => set("mileage_km", ev.target.value.replace(/[^\d\s]/g, ""))} error={errors.mileage_km} hint={form.is_new ? e.mileageNewHint : undefined} />
                <Select label={e.fuel} value={form.fuel} onChange={(v) => set("fuel", v)} error={errors.fuel} options={FUEL.map((f) => [f, t.values.fuel[f]])} placeholder={e.choose} />
                <Field label={e.engine} optional value={form.engine} maxLength={80} onChange={(ev) => set("engine", ev.target.value)} hint={electric ? e.engineHintElectric : e.engineHint} />
                <Field label={e.power} optional inputMode="numeric" value={form.power_hp} onChange={(ev) => set("power_hp", ev.target.value.replace(/\D/g, ""))} error={errors.power_hp} />
                {!electric && (
                  <Select label={e.cylinders} optional value={form.cylinders} onChange={(v) => set("cylinders", v)} error={errors.cylinders} options={["2", "3", "4", "5", "6", "8", "10", "12", "16"].map((n) => [n, n])} placeholder={e.choose} />
                )}
                <Select label={e.transmission} value={form.transmission} onChange={(v) => set("transmission", v)} error={errors.transmission} options={GEARBOX.map((g) => [g, t.values.transmission[g]])} placeholder={e.choose} />
                <Select label={e.drivetrain} value={form.drivetrain} onChange={(v) => set("drivetrain", v)} error={errors.drivetrain} options={DRIVE.map((d) => [d, t.values.drivetrain[d]])} placeholder={e.choose} />
                <Select label={e.exteriorColor} optional value={form.exterior_color} onChange={(v) => set("exterior_color", v)} options={COLORS.map((c) => [c, t.search.panel.colors[c]])} placeholder={e.choose} />
                <Select label={e.interiorColor} optional value={form.interior_color} onChange={(v) => set("interior_color", v)} options={COLORS.map((c) => [c, t.search.panel.colors[c]])} placeholder={e.choose} />
                <Select label={e.doors} optional value={form.doors} onChange={(v) => set("doors", v)} error={errors.doors} options={["2", "3", "4", "5"].map((n) => [n, n])} placeholder={e.choose} />
                <Select label={e.seats} optional value={form.seats} onChange={(v) => set("seats", v)} error={errors.seats} options={["2", "4", "5", "6", "7", "8", "9"].map((n) => [n, n])} placeholder={e.choose} />
              </Grid>
              <Features value={form.features} onChange={(v) => set("features", v)} />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              {used ? (
                <>
                  <ChoiceCards
                    legend={e.condition}
                    value={form.condition}
                    onChange={(v) => set("condition", v)}
                    error={errors.condition}
                    options={CONDITIONS.map((c) => [c, e.conditions[c], e.conditionHints[c]] as const)}
                  />
                  <Grid>
                    <Select label={e.accidents} value={form.accident_history} onChange={(v) => set("accident_history", v)} error={errors.accident_history} options={ACCIDENTS.map((a) => [a, e.accidentOptions[a]])} placeholder={e.choose} />
                    <Select label={e.titleStatus} value={form.title_status} onChange={(v) => set("title_status", v)} error={errors.title_status} options={TITLES.map((s) => [s, e.titleOptions[s]])} placeholder={e.choose} />
                    <Field label={e.warranty} optional value={form.warranty} maxLength={300} onChange={(ev) => set("warranty", ev.target.value)} hint={e.warrantyHint} />
                    <Field label={e.carfax} optional type="url" inputMode="url" value={form.carfax_url} maxLength={500} onChange={(ev) => set("carfax_url", ev.target.value.trim())} error={errors.carfax_url} hint={e.carfaxHint} autoComplete="off" />
                  </Grid>
                  {business && (
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40">
                      <input type="checkbox" checked={form.certified} onChange={(ev) => set("certified", ev.target.checked)} className="mt-0.5 h-4 w-4 accent-blue" />
                      <span>
                        <span className="block text-[14.5px] font-semibold text-ink">{t.pro.inventory.certified}</span>
                        <span className="text-[13px] text-muted">{t.pro.inventory.certifiedHint}</span>
                      </span>
                    </label>
                  )}
                  <TextArea label={e.maintenance} optional value={form.maintenance_notes} max={2000} onChange={(v) => set("maintenance_notes", v)} hint={e.maintenanceHint} />
                </>
              ) : (
                <>
                  <Notice tone="info">{e.newVehicleNote}</Notice>
                  <Grid>
                    <Field label={e.warranty} optional value={form.warranty} maxLength={300} onChange={(ev) => set("warranty", ev.target.value)} hint={e.warrantyNewHint} />
                  </Grid>
                </>
              )}
              <p className="text-[12.5px] text-muted">{e.declaredNote}</p>
            </div>
          )}

          {step === PHOTOS && id && auth.user && (
            <PhotoManager folder={business?.orgId ?? auth.user.id} listingId={id} photos={photos} onChange={setPhotos} />
          )}

          {step === PRICE && (
            <div className="space-y-6">
              <Grid>
                <Field label={e.price} inputMode="numeric" value={form.price} onChange={(ev) => set("price", ev.target.value.replace(/[^\d\s]/g, ""))} error={errors.price} hint={e.priceHint} />
                <ChoiceCards
                  legend={e.priceType}
                  compact
                  value={form.price_negotiable ? "negotiable" : "firm"}
                  onChange={(v) => set("price_negotiable", v === "negotiable")}
                  options={[
                    ["firm", e.priceFirm],
                    ["negotiable", e.priceNegotiable],
                  ]}
                />
              </Grid>
              <TextArea label={e.description} value={form.description} max={5000} rows={7} onChange={(v) => set("description", v)} error={errors.description} hint={e.descriptionHint} />
              <Grid>
                <Field label={e.city} value={form.city} maxLength={120} onChange={(ev) => set("city", ev.target.value)} error={errors.city} autoComplete="address-level2" />
                <Field label={e.postal} optional value={form.postal_code} maxLength={7} onChange={(ev) => set("postal_code", ev.target.value.toUpperCase())} error={errors.postal_code} autoComplete="postal-code" />
              </Grid>
              <Contact
                value={form.contact_methods}
                onChange={(v) => set("contact_methods", v)}
                error={errors.contact_methods}
                phoneMissing={phoneMissing}
              />
              <TextArea label={e.saleTerms} optional value={form.sale_terms} max={1000} onChange={(v) => set("sale_terms", v)} hint={e.saleTermsHint} />
              {business && (
                <Field
                  label={t.pro.links.sourceUrl}
                  optional
                  type="url"
                  inputMode="url"
                  value={form.source_url}
                  maxLength={1000}
                  onChange={(ev) => set("source_url", ev.target.value)}
                  error={errors.source_url}
                  hint={t.pro.links.sourceUrlHint}
                  autoComplete="off"
                />
              )}
            </div>
          )}

          {step === REVIEW && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-muted">{e.editSection}</span>
                {STEP_KEYS.slice(0, REVIEW).map((k, i) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => goTo(i)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold text-ink-soft transition-colors hover:border-blue/40 hover:text-blue"
                  >
                    {e.steps[k]}
                  </button>
                ))}
              </div>
              {(status === "online" || status === "paused") && <Notice tone="info">{e.onlineNote}</Notice>}
              {!verified && <Notice tone="error">{e.accountUnverified}</Notice>}
              <div className="-mx-2 rounded-2xl border border-line bg-paper/50 p-3 sm:mx-0 sm:p-6">
                <p className="mb-4 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">{e.previewLabel}</p>
                <ListingPreview data={preview} />
              </div>
              <p className="text-[13.5px] text-muted">{e.reviewNote}</p>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
          {step > 0 && (
            <button type="button" onClick={() => goTo(step - 1)} className="btn-secondary">
              <IconChevron className="h-4 w-4 rotate-180" />
              {e.previous}
            </button>
          )}
          <span className="hidden flex-1 sm:block" />
          <button type="button" onClick={saveDraft} disabled={busy} className="btn-secondary">
            {e.saveDraft}
          </button>
          {step < REVIEW ? (
            <button type="button" onClick={next} disabled={busy} aria-busy={busy || undefined} className="btn-primary">
              <span>{e.next}</span>
              <IconChevron className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={busy || !verified} aria-busy={busy || undefined} className="btn-primary">
              <span>{["draft", "paused", "archived"].includes(status) ? e.submit : e.saveChanges}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** Barre de progression en six segments ; les étapes atteintes sont cliquables. */
function Progress({
  steps,
  step,
  reached,
  onSelect,
}: {
  steps: string[];
  step: number;
  reached: number;
  onSelect: (i: number) => void;
}) {
  const e = useLanguage().t.dash.editor;
  return (
    <nav aria-label={e.progress} className="mb-6">
      <p className="mb-2.5 text-[13px] font-semibold text-muted sm:hidden">
        {e.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(steps.length))} · <span className="text-ink">{steps[step]}</span>
      </p>
      <ol className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {steps.map((label, i) => {
          const reachable = i <= reached;
          const complete = i < reached && i !== step;
          return (
            <li key={label} className="min-w-0">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => onSelect(i)}
                aria-current={i === step ? "step" : undefined}
                aria-label={`${i + 1}. ${label}`}
                className="group block w-full text-left disabled:cursor-default"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-colors duration-300",
                    i === step ? "bg-blue" : complete ? "bg-blue/45 group-hover:bg-blue/70" : "bg-line",
                  )}
                />
                <span
                  className={cn(
                    "mt-2 hidden items-start gap-1.5 text-[12.5px] leading-snug font-semibold sm:flex",
                    i === step ? "text-blue-deep" : reachable ? "text-ink-soft group-hover:text-blue" : "text-muted",
                  )}
                >
                  {complete ? (
                    <IconCheck className="mt-px h-3.5 w-3.5 shrink-0 text-blue" strokeWidth={3} />
                  ) : (
                    <span className="tabular-nums">{i + 1}.</span>
                  )}
                  <span>{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepHead({ index, total, title, copy }: { index: number; total: number; title: string; copy: string }) {
  const e = useLanguage().t.dash.editor;
  return (
    <div className="mb-6">
      <p className="text-[12px] font-semibold tracking-[0.08em] text-blue uppercase">
        {e.stepOf.replace("{n}", String(index + 1)).replace("{total}", String(total))}
      </p>
      <h2 className="mt-1 font-display text-[1.3rem] font-bold text-ink">{title}</h2>
      <p className="mt-1 text-[14px] text-muted">{copy}</p>
    </div>
  );
}

function yearOptions(): [string, string][] {
  const max = new Date().getFullYear() + 1;
  return Array.from({ length: max - 1950 + 1 }, (_, i) => String(max - i)).map((y) => [y, y]);
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

/** Cartes de choix unique (boutons radio). */
function ChoiceCards({
  legend,
  value,
  onChange,
  options,
  error,
  compact,
}: {
  legend: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly (readonly [string, string, string?])[];
  error?: string;
  compact?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13.5px] font-semibold text-ink">{legend}</legend>
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-2")}>
        {options.map(([v, label, hint]) => (
          <label
            key={v}
            className={cn(
              "flex cursor-pointer flex-col justify-center rounded-xl border px-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
              compact ? "min-h-[46px] py-2" : "py-3",
              value === v ? "border-blue bg-blue-soft" : error ? "border-red-400" : "border-line hover:border-line-strong",
            )}
          >
            <input type="radio" value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            <span className="text-[14.5px] font-semibold text-ink">{label}</span>
            {hint && <span className="mt-0.5 text-[13px] text-muted">{hint}</span>}
          </label>
        ))}
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}

function Features({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t, locale } = useLanguage();
  return (
    <fieldset>
      <legend className="mb-3 text-[13.5px] font-semibold text-ink">
        {t.dash.editor.features} <span className="font-normal text-muted">({t.auth.fields.optional})</span>
      </legend>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {listingFeatureOptions(locale).map((f) => {
          const on = value.includes(f.key);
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
                onChange={() => onChange(on ? value.filter((k) => k !== f.key) : [...value, f.key])}
                className="h-4 w-4 accent-blue"
              />
              {f.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Contact({
  value,
  onChange,
  error,
  phoneMissing,
}: {
  value: ContactMethod[];
  onChange: (v: ContactMethod[]) => void;
  error?: string;
  phoneMissing: boolean;
}) {
  const e = useLanguage().t.dash.editor;
  return (
    <fieldset>
      <legend className="mb-1 text-[13.5px] font-semibold text-ink">{e.contact}</legend>
      <p className="mb-3 text-[13px] text-muted">{e.contactHint}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {CONTACT_METHODS.map((m) => {
          const on = value.includes(m);
          return (
            <label
              key={m}
              className={cn(
                "flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-[14px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/40",
                on ? "border-blue bg-blue-soft text-blue-deep" : "border-line text-ink-soft hover:border-line-strong",
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onChange(on ? value.filter((k) => k !== m) : [...value, m])}
                className="h-4 w-4 accent-blue"
              />
              {e.contactOptions[m]}
            </label>
          );
        })}
      </div>
      <FieldError message={error} />
      {phoneMissing && !error && (
        <p className="mt-1.5 text-[12.5px] text-muted">
          {e.errors.contactPhone}{" "}
          <Link href="/compte/parametres" className="font-semibold text-blue hover:underline">
            {e.settingsLink}
          </Link>
        </p>
      )}
    </fieldset>
  );
}

/**
 * Liste dépendante avec saisie libre : « Autre… » ouvre un champ texte. Sans
 * proposition connue, seul le champ texte est affiché.
 */
function ChoiceOrText({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder,
  otherLabel,
  maxLength,
  error,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  disabled: boolean;
  placeholder: string;
  otherLabel: string;
  maxLength: number;
  error?: string;
  optional?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const known = options.includes(value);
  const freeText = !disabled && options.length === 0;
  const isCustom = !disabled && (custom || (value !== "" && !known));
  if (freeText) {
    return <Field label={label} optional={optional} value={value} maxLength={maxLength} onChange={(ev) => onChange(ev.target.value)} error={error} autoComplete="off" />;
  }
  return (
    <div className="space-y-2">
      <Select
        label={label}
        optional={optional}
        value={isCustom ? "__other" : value}
        onChange={(v) => {
          setCustom(v === "__other");
          onChange(v === "__other" ? (known ? "" : value) : v);
        }}
        options={[...options.map((o) => [o, o] as const), ["__other", otherLabel] as const]}
        placeholder={placeholder}
        error={isCustom ? undefined : error}
        disabled={disabled}
      />
      {isCustom && (
        <div>
          <input
            aria-label={`${label} : ${otherLabel}`}
            placeholder={otherLabel}
            value={value}
            maxLength={maxLength}
            onChange={(ev) => onChange(ev.target.value)}
            aria-invalid={error ? true : undefined}
            className={cn("field", error && "border-red-400")}
            autoComplete="off"
            autoFocus
          />
          <FieldError message={error} />
        </div>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  optional,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly (readonly [string, string])[];
  placeholder: string;
  error?: string;
  optional?: boolean;
  disabled?: boolean;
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
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn("field disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted", error && "border-red-400")}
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

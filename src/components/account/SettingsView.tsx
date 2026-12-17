"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Field, Notice } from "@/components/auth/AuthUi";
import { MfaSettings, useTotpFactors } from "@/components/auth/Mfa";
import { Avatar } from "@/components/auth/ProfileMenu";
import { IconDownload, IconImage, IconTrash } from "@/components/icons";
import { LOCALES, type Locale } from "@/i18n/dictionaries";
import { useLanguage } from "@/i18n/LanguageProvider";
import { processImage } from "@/lib/account/images";
import { PHOTO_BUCKET } from "@/lib/account/listings";
import { useAuth, type NotificationPrefs } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { authErrorMessage, isStrongPassword, PHONE_RE } from "@/lib/auth/errors";
import { cn } from "@/lib/utils";
import { DELETED_FLAG, PageHead, Panel } from "./AccountShell";
import { SoonBadge, Switch } from "./bits";

type Status = { tone: "success" | "error"; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return <Notice tone={status.tone}>{status.text}</Notice>;
}

export function SettingsView() {
  const t = useLanguage().t;
  const s = t.dash.settings;
  return (
    <>
      <PageHead title={s.title} subtitle={s.subtitle} />
      <div className="space-y-6">
        <ProfileSection />
        <PhotoSection />
        <PasswordSection />
        <Section id="securite" title={s.mfa}>
          <MfaSettings />
        </Section>
        <LanguageSection />
        <NotificationsSection />
        <PrivacySection />
        <DeleteSection />
      </div>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-28">
      <Panel title={title}>{children}</Panel>
    </div>
  );
}

function ProfileSection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const p = auth.profile;
  const [first, setFirst] = useState(p?.first_name ?? "");
  const [last, setLast] = useState(p?.last_name === "-" ? "" : (p?.last_name ?? ""));
  const [phone, setPhone] = useState(p?.phone ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!first.trim()) found.first = t.auth.errors.required;
    if (!last.trim()) found.last = t.auth.errors.required;
    if (phone.trim() && !PHONE_RE.test(phone.trim())) found.phone = t.auth.errors.phone;
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length || !auth.user) return;
    setBusy(true);
    const { error } = await getSupabase()!
      .from("profiles")
      .update({ first_name: first.trim(), last_name: last.trim(), phone: phone.trim() || null })
      .eq("id", auth.user.id);
    setBusy(false);
    if (error) setStatus({ tone: "error", text: t.auth.errors.generic });
    else {
      setStatus({ tone: "success", text: s.saved });
      void auth.refresh();
    }
  }

  return (
    <Section id="profil" title={s.profile}>
      <form noValidate onSubmit={submit} className="space-y-5">
        <StatusLine status={status} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.auth.fields.firstName} autoComplete="given-name" maxLength={80} value={first} onChange={(e) => setFirst(e.target.value)} error={errors.first} />
          <Field label={t.auth.fields.lastName} autoComplete="family-name" maxLength={80} value={last} onChange={(e) => setLast(e.target.value)} error={errors.last} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.auth.fields.email} value={auth.user?.email ?? ""} readOnly disabled hint={s.emailHint} />
          <Field label={t.auth.fields.phone} optional type="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
        </div>
        <button type="submit" className="btn-primary" aria-busy={busy || undefined} disabled={busy}>
          <span>{s.save}</span>
        </button>
      </form>
    </Section>
  );
}

function PhotoSection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (!auth.user) return;
    setStatus(null);
    setBusy(true);
    const processed = await processImage(file, { maxSize: 512, square: true, quality: 0.85 });
    if (typeof processed === "string") {
      setBusy(false);
      setStatus({ tone: "error", text: s.photoErrors[processed] });
      return;
    }
    const supabase = getSupabase()!;
    const path = `${auth.user.id}/avatar.jpg`;
    const { error } = await supabase.storage
      .from("avatars")
      .upload(path, processed.blob, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
    if (error) {
      setBusy(false);
      setStatus({ tone: "error", text: t.auth.errors.generic });
      return;
    }
    const url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    await supabase.from("profiles").update({ avatar_url: url }).eq("id", auth.user.id);
    setBusy(false);
    setStatus({ tone: "success", text: s.photoSaved });
    void auth.refresh();
  }

  async function removePhoto() {
    if (!auth.user) return;
    const supabase = getSupabase()!;
    await supabase.storage.from("avatars").remove([`${auth.user.id}/avatar.jpg`]);
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", auth.user.id);
    setStatus(null);
    void auth.refresh();
  }

  return (
    <Section id="photo" title={s.photo}>
      <div className="flex flex-wrap items-center gap-5">
        <span className="scale-150 p-3">
          <Avatar />
        </span>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
          <button type="button" className="btn-secondary" onClick={() => input.current?.click()} aria-busy={busy || undefined} disabled={busy}>
            <IconImage className="h-4 w-4" />
            <span>{auth.profile?.avatar_url ? s.photoChange : s.photoAdd}</span>
          </button>
          {auth.profile?.avatar_url && (
            <button type="button" className="btn-secondary hover:border-red-200 hover:text-red-700" onClick={removePhoto}>
              <IconTrash className="h-4 w-4" />
              {s.photoRemove}
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-[12.5px] text-muted">{s.photoHint}</p>
      {status && (
        <div className="mt-4">
          <StatusLine status={status} />
        </div>
      )}
    </Section>
  );
}

function PasswordSection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!current) found.current = t.auth.errors.required;
    if (!isStrongPassword(next)) found.next = t.auth.errors.passwordWeak;
    if (confirm !== next) found.confirm = t.auth.errors.passwordMismatch;
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length || !auth.user?.email) return;
    setBusy(true);
    const supabase = getSupabase()!;
    // Vérifie le mot de passe actuel (et rend la session « récente »).
    const check = await supabase.auth.signInWithPassword({ email: auth.user.email, password: current });
    if (check.error) {
      setBusy(false);
      setErrors({ current: check.error.code === "invalid_credentials" ? s.wrongPassword : authErrorMessage(check.error, t) });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) {
      setStatus({ tone: "error", text: authErrorMessage(error, t) });
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setStatus({ tone: "success", text: s.passwordSaved });
  }

  return (
    <Section id="mot-de-passe" title={s.password}>
      <form noValidate onSubmit={submit} className="max-w-md space-y-5">
        <StatusLine status={status} />
        <Field label={s.currentPassword} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} />
        <Field label={t.auth.fields.newPassword} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} hint={t.auth.fields.passwordHint} />
        <Field label={t.auth.fields.passwordConfirm} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
        <button type="submit" className="btn-primary" aria-busy={busy || undefined} disabled={busy}>
          <span>{s.changePassword}</span>
        </button>
      </form>
    </Section>
  );
}

function LanguageSection() {
  const { t, setLocale } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const current = auth.profile?.locale ?? "fr";

  async function choose(code: Locale) {
    if (!auth.user) return;
    setLocale(code);
    await getSupabase()!.from("profiles").update({ locale: code }).eq("id", auth.user.id);
    void auth.refresh();
  }

  return (
    <Section id="langue" title={s.language}>
      <p className="mb-4 text-[14px] text-muted">{s.languageHint}</p>
      <div role="radiogroup" aria-label={s.language} className="grid max-w-md grid-cols-3 gap-2">
        {LOCALES.map((l) => (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={current === l.code}
            onClick={() => choose(l.code)}
            className={cn(
              "rounded-xl border px-3 py-2.5 text-[14px] font-semibold transition-colors",
              current === l.code ? "border-blue bg-blue-soft text-blue-deep" : "border-line text-ink-soft hover:border-line-strong",
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
    </Section>
  );
}

function NotificationsSection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const prefs = auth.profile?.notification_prefs;

  async function set(key: keyof NotificationPrefs, value: boolean) {
    if (!auth.user || !prefs) return;
    await getSupabase()!.from("profiles").update({ notification_prefs: { ...prefs, [key]: value } }).eq("id", auth.user.id);
    void auth.refresh();
  }

  const rows: { key: keyof NotificationPrefs; label: string; hint: string; soon?: boolean }[] = [
    { key: "newListings", label: s.notif.newListings, hint: s.notif.newListingsHint },
    { key: "priceDrops", label: s.notif.priceDrops, hint: s.notif.priceDropsHint },
    { key: "unavailable", label: s.notif.unavailable, hint: s.notif.unavailableHint },
    { key: "messages", label: s.notif.messages, hint: s.notif.messagesHint, soon: true },
    { key: "email", label: s.notif.email, hint: s.notif.emailHint, soon: true },
  ];

  return (
    <Section id="notifications" title={s.notifications}>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-ink">
                {r.label}
                {r.soon && <SoonBadge label={t.auth.menu.soon} />}
              </p>
              <p className="mt-0.5 text-[13px] text-muted">{r.hint}</p>
            </div>
            <Switch
              checked={r.soon ? false : Boolean(prefs?.[r.key])}
              disabled={r.soon || !prefs}
              onChange={(v) => set(r.key, v)}
              label={r.label}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function PrivacySection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const [busy, setBusy] = useState(false);

  async function exportData() {
    if (!auth.user) return;
    setBusy(true);
    const supabase = getSupabase()!;
    const [profile, favorites, searches, comparisons, listings, photos] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle(),
      supabase.from("favorites").select("*"),
      supabase.from("saved_searches").select("*"),
      supabase.from("saved_comparisons").select("*"),
      // Données personnelles seulement (pas l'inventaire d'une entreprise).
      supabase.from("listings").select("*").is("organization_id", null),
      supabase.from("listing_photos").select("*, listings!inner(organization_id)").is("listings.organization_id", null),
    ]);
    const payload = {
      exported_at: new Date().toISOString(),
      account: { id: auth.user.id, email: auth.user.email, created_at: auth.user.created_at },
      profile: profile.data,
      favorites: favorites.data,
      saved_searches: searches.data,
      saved_comparisons: comparisons.data,
      listings: listings.data,
      listing_photos: photos.data,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `autiva-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBusy(false);
  }

  return (
    <Section id="confidentialite" title={s.privacy}>
      <p className="text-[14.5px] leading-relaxed text-ink-soft">{s.privacyCopy}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-muted">
        {s.privacyItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={exportData} aria-busy={busy || undefined} disabled={busy}>
          <IconDownload className="h-4 w-4" />
          <span>{s.export}</span>
        </button>
        <Link href="/confidentialite" className="btn-secondary">
          {s.privacyPolicy}
        </Link>
      </div>
    </Section>
  );
}

function DeleteSection() {
  const { t } = useLanguage();
  const s = t.dash.settings;
  const auth = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { verified: factor } = useTotpFactors();
  // Membre d'une entreprise : code de double authentification exigé.
  const needsCode = auth.memberships.length > 0 && Boolean(factor);

  async function confirmDelete(e: FormEvent) {
    e.preventDefault();
    if (word.trim().toUpperCase() !== s.deleteWord) {
      setError(s.deleteWordError.replace("{word}", s.deleteWord));
      return;
    }
    if (!auth.user?.email) return;
    setBusy(true);
    setError(null);
    const supabase = getSupabase()!;
    const check = await supabase.auth.signInWithPassword({ email: auth.user.email, password });
    if (check.error) {
      setBusy(false);
      setError(check.error.code === "invalid_credentials" ? s.wrongPassword : authErrorMessage(check.error, t));
      return;
    }
    if (needsCode && factor) {
      const mfa = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (mfa.error) {
        setBusy(false);
        setError(t.auth.mfa.codeInvalid);
        return;
      }
      // Entreprises : refus si d'autres membres dépendent de l'administrateur ;
      // seul membre, les fichiers de l'entreprise partent avec le compte.
      for (const m of auth.memberships.filter((x) => x.role === "owner")) {
        const { data: team } = await supabase.rpc("org_team", { org: m.organization.id });
        const others = ((team ?? []) as { is_me: boolean; role: string }[]).filter((x) => !x.is_me);
        if (others.length && !others.some((x) => x.role === "owner")) {
          setBusy(false);
          setError(s.ownerHasMembers.replace("{org}", m.organization.commercial_name));
          return;
        }
        if (others.length === 0) {
          const orgId = m.organization.id;
          const { data: orgPhotos } = await supabase
            .from("listing_photos")
            .select("path, listings!inner(organization_id)")
            .eq("listings.organization_id", orgId);
          if (orgPhotos?.length) await supabase.storage.from(PHOTO_BUCKET).remove(orgPhotos.map((p) => p.path as string));
          const { data: media } = await supabase.storage.from("org-media").list(orgId);
          if (media?.length) await supabase.storage.from("org-media").remove(media.map((f) => `${orgId}/${f.name}`));
        }
      }
    }
    // Fichiers d'abord (photos des annonces personnelles, photo de profil), puis le compte.
    const { data: photos } = await supabase
      .from("listing_photos")
      .select("path, listings!inner(organization_id)")
      .is("listings.organization_id", null);
    if (photos?.length) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((p) => p.path as string));
    await supabase.storage.from("avatars").remove([`${auth.user.id}/avatar.jpg`]);
    const { error: rpcError } = await supabase.rpc("delete_my_account");
    if (rpcError) {
      setBusy(false);
      setError(rpcError.message.includes("owner_has_members") ? s.ownerHasMembers.replace("{org}", "") : t.auth.errors.generic);
      return;
    }
    // Lu par la garde de l'espace personnel : redirige avec le bon message.
    window.sessionStorage.setItem(DELETED_FLAG, "1");
    await auth.signOut();
    router.replace("/connexion?deleted=1");
  }

  return (
    <div id="suppression" className="scroll-mt-28 rounded-2xl border border-red-200 bg-white p-5 sm:p-6">
      <h2 className="font-display text-[1.08rem] font-bold text-red-700">{s.delete}</h2>
      <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">{s.deleteCopy}</p>
      {auth.memberships.length > 0 && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">{s.deleteBusiness}</p>}
      {!open ? (
        <button type="button" className="btn-secondary mt-4 border-red-200 text-red-700 hover:bg-red-50" onClick={() => setOpen(true)}>
          <IconTrash className="h-4 w-4" />
          {s.deleteStart}
        </button>
      ) : (
        <form noValidate onSubmit={confirmDelete} className="mt-5 max-w-md space-y-4">
          {error && <Notice>{error}</Notice>}
          <Field label={s.deleteType.replace("{word}", s.deleteWord)} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          <Field label={s.currentPassword} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {needsCode && (
            <Field label={t.auth.mfa.codeLabel} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary bg-red-600 hover:bg-red-700" aria-busy={busy || undefined} disabled={busy}>
              <span>{s.deleteConfirm}</span>
            </button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              {t.dash.searches.cancel}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

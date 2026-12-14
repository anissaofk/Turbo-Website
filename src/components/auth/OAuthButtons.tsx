"use client";

import { useT } from "@/i18n/LanguageProvider";
import { getSupabase, OAUTH_PROVIDERS, siteUrl } from "@/lib/auth/client";

/** Affiché uniquement si Google / Apple sont réellement configurés. */
export function OAuthButtons({ next }: { next: string }) {
  const t = useT();
  if (OAUTH_PROVIDERS.length === 0) return null;

  function start(provider: "google" | "apple") {
    getSupabase()?.auth.signInWithOAuth({
      provider,
      options: { redirectTo: siteUrl(`/auth/confirmer/?next=${encodeURIComponent(next)}`) },
    });
  }

  return (
    <>
      <div className="space-y-3">
        {OAUTH_PROVIDERS.map((p) => (
          <button key={p} type="button" className="btn-secondary w-full" onClick={() => start(p)}>
            {p === "google" ? t.auth.login.google : t.auth.login.apple}
          </button>
        ))}
      </div>
      <div className="my-6 flex items-center gap-3 text-[12.5px] font-semibold tracking-wide text-muted uppercase">
        <span className="h-px flex-1 bg-line" />
        {t.auth.login.or}
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}

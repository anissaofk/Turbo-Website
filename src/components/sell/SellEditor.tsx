"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ListingEditor } from "@/components/account/ListingEditor";
import { AuthUnavailable } from "@/components/auth/AuthUnavailable";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";

/** Formulaire de vente d'un particulier (connexion requise : brouillons enregistrés en base). */
export function SellEditor() {
  const t = useT();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();

  useEffect(() => {
    if (auth.status !== "signedOut") return;
    const here = query ? `${pathname}?${query}` : pathname;
    router.replace(`/connexion?next=${encodeURIComponent(here)}`);
  }, [auth.status, pathname, query, router]);

  if (auth.status === "disabled") return <AuthUnavailable />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {auth.status === "signedIn" ? (
        <ListingEditor editorPath="/sell/annonce" />
      ) : (
        <p className="text-[14px] text-muted">{t.dash.loading}</p>
      )}
    </div>
  );
}

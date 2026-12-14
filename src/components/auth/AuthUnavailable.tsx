"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";
import { AuthCard } from "./AuthUi";

/** Aucun projet d'authentification configuré : on le dit, sans simuler de formulaire. */
export function AuthUnavailable() {
  const t = useT();
  return (
    <AuthCard title={t.auth.menu.label} subtitle={t.auth.menu.unavailable}>
      <Link href="/" className="btn-secondary w-full">
        {t.nav.home}
      </Link>
    </AuthCard>
  );
}

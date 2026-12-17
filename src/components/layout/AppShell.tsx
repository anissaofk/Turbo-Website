"use client";

import { FavoriteGate } from "@/components/auth/FavoriteGate";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { AccountSync } from "@/lib/account/sync";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import type { Locale } from "@/i18n/dictionaries";

export function AppShell({
  children,
  initialLocale = "fr",
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  return (
    <LanguageProvider initialLocale={initialLocale}>
      <AuthProvider>
        <AccountSync />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <FavoriteGate />
      </AuthProvider>
    </LanguageProvider>
  );
}

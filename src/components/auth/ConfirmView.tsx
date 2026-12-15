"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { IconCheck } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { peekReturnPath } from "@/lib/garage";
import { useAuth } from "@/lib/auth/AuthProvider";
import { safeNext } from "@/lib/auth/client";
import { AuthCard, AuthSpinner } from "./AuthUi";
import { AuthUnavailable } from "./AuthUnavailable";
import { verifyOnce } from "./verifyOnce";

/** Retour des liens de confirmation (courriel) et des connexions Google / Apple. */
export function ConfirmView() {
  const t = useT();
  const c = t.auth.confirm;
  const params = useSearchParams();
  const router = useRouter();
  const auth = useAuth();
  const tokenHash = params.get("token_hash");
  const isOAuth = params.has("code");
  const next = safeNext(params.get("next"));
  // Inscription commencée depuis une annonce (favori) : retour à cette page.
  // Rendu côté client seulement (paramètres d'URL), localStorage est donc lisible.
  const [returnPath] = useState(() => (typeof window === "undefined" ? null : peekReturnPath()));
  const [result, setResult] = useState<"checking" | "ok" | "invalid">(
    tokenHash || isOAuth ? "checking" : "invalid",
  );

  useEffect(() => {
    if (!tokenHash) return;
    let alive = true;
    verifyOnce(tokenHash, "email").then((ok) => {
      if (alive) setResult(ok ? "ok" : "invalid");
    });
    return () => {
      alive = false;
    };
  }, [tokenHash]);

  // OAuth : la bibliothèque échange le code toute seule, on attend la session.
  useEffect(() => {
    if (isOAuth && auth.status === "signedIn") router.replace(next);
  }, [isOAuth, auth.status, next, router]);

  if (auth.status === "disabled") return <AuthUnavailable />;

  if (result === "checking") {
    return (
      <AuthCard title={t.auth.menu.label}>
        <AuthSpinner label={c.checking} />
      </AuthCard>
    );
  }

  if (result === "invalid") {
    return (
      <AuthCard title={c.invalidTitle} subtitle={c.invalidCopy}>
        <Link href="/connexion" className="btn-primary w-full">
          {c.toLogin}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={c.successTitle} subtitle={c.successCopy}>
      <div className="mb-6 flex justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
          <IconCheck className="h-7 w-7" strokeWidth={2.4} />
        </span>
      </div>
      {returnPath ? (
        <Link href={returnPath} className="btn-primary w-full">
          {c.back}
        </Link>
      ) : (
        <Link href={auth.memberships.length ? "/pro" : "/compte"} className="btn-primary w-full">
          {c.cta}
        </Link>
      )}
    </AuthCard>
  );
}

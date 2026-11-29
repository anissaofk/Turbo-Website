"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

export default function NotFound() {
  const t = useT();

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start px-4 py-24 sm:px-6">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 title-page">{t.notFound.title}</h1>
      <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
        {t.notFound.copy}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/search" className="btn-primary">
          {t.notFound.cta}
        </Link>
        <Link href="/" className="btn-secondary">
          {t.notFound.home}
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useT } from "@/i18n/LanguageProvider";

export function SearchPageHeader() {
  const t = useT();

  return (
    <div className="animate-rise max-w-3xl">
      <p className="eyebrow">
        {t.search.pageEyebrow}
      </p>
      <h1 className="mt-2 title-page">
        {t.search.pageTitle}
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{t.search.pageSubtitle}</p>
    </div>
  );
}

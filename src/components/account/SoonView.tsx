"use client";

import { IconCalendar, IconChat } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { EmptyState, PageHead } from "./AccountShell";
import { SoonBadge } from "./bits";

/** Messages et rendez-vous : espace prévu, pas encore actif (aucune donnée fictive). */
export function SoonView({ kind }: { kind: "messages" | "appointments" }) {
  const t = useT();
  const s = t.dash.soon[kind];
  return (
    <>
      <PageHead title={s.title} action={<SoonBadge label={t.auth.menu.soon} />} />
      <EmptyState icon={kind === "messages" ? IconChat : IconCalendar} title={s.emptyTitle} copy={s.copy} />
    </>
  );
}

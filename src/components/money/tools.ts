import type { ComponentType, SVGProps } from "react";
import { IconCalculator, IconCalendar, IconChart, IconCompare, IconSwap, IconWallet } from "@/components/icons";

export type FinanceToolId = "financing" | "lease" | "ownership" | "compare" | "tradein" | "capacity";

/**
 * Les six modules, dans l'ordre de la page. `live` : réellement fonctionnel ;
 * les autres sont affichés « en développement », sans lien (navigation et
 * page des outils).
 */
export const FINANCE_TOOLS: { id: FinanceToolId; href: string; icon: ComponentType<SVGProps<SVGSVGElement>>; live: boolean }[] = [
  { id: "financing", href: "/transparence-financiere/financement", icon: IconCalculator, live: true },
  { id: "lease", href: "/transparence-financiere/location", icon: IconCalendar, live: true },
  { id: "ownership", href: "/transparence-financiere/possession", icon: IconWallet, live: true },
  { id: "compare", href: "/transparence-financiere/comparateur", icon: IconCompare, live: true },
  { id: "tradein", href: "/transparence-financiere/reprise", icon: IconSwap, live: true },
  { id: "capacity", href: "/transparence-financiere/capacite", icon: IconChart, live: true },
];

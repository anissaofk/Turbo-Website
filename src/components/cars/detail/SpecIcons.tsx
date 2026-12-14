import type { SVGProps } from "react";

/** Icônes fines de la fiche technique (même trait que components/icons) */

type P = SVGProps<SVGSVGElement>;

function base(props: P) {
  return {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
  };
}

export const SpecIcon = {
  year: (p: P) => (
    <svg {...base(p)}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  ),
  mileage: (p: P) => (
    <svg {...base(p)}>
      <path d="M4.2 17a8.5 8.5 0 1 1 15.6 0" />
      <path d="m12 13 3.5-4" />
      <circle cx="12" cy="13" r="1.2" />
    </svg>
  ),
  body: (p: P) => (
    <svg {...base(p)}>
      <path d="M3 14.5V12l2-4.5A2 2 0 0 1 6.8 6.3h8.7a2 2 0 0 1 1.6.8L20 11l1 1v2.5" />
      <path d="M3 14.5h18M3 11h17" />
      <circle cx="7" cy="16.5" r="1.8" />
      <circle cx="17" cy="16.5" r="1.8" />
    </svg>
  ),
  fuel: (p: P) => (
    <svg {...base(p)}>
      <path d="M5 20V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V20M4 20h11M5 10h9" />
      <path d="M14 8h1.5a2 2 0 0 1 2 2v5.5a1.5 1.5 0 0 0 3 0V8.5L18 6" />
    </svg>
  ),
  engine: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 10v6M4 13h2M6 9h3V7h5v2h2l2 2h2v6h-2l-2 2H9l-3-3V9Z" />
    </svg>
  ),
  cylinders: (p: P) => (
    <svg {...base(p)}>
      <rect x="4" y="9" width="4" height="10" rx="1" />
      <rect x="10" y="9" width="4" height="10" rx="1" />
      <rect x="16" y="9" width="4" height="10" rx="1" />
      <path d="M6 9V5M12 9V5M18 9V5" />
    </svg>
  ),
  transmission: (p: P) => (
    <svg {...base(p)}>
      <circle cx="6" cy="6" r="1.6" />
      <circle cx="12" cy="6" r="1.6" />
      <circle cx="18" cy="6" r="1.6" />
      <circle cx="6" cy="18" r="1.6" />
      <circle cx="12" cy="18" r="1.6" />
      <path d="M6 7.6v8.8M12 7.6v8.8M18 7.6V12H6" />
    </svg>
  ),
  drivetrain: (p: P) => (
    <svg {...base(p)}>
      <rect x="3.5" y="3.5" width="3.5" height="6" rx="1" />
      <rect x="17" y="3.5" width="3.5" height="6" rx="1" />
      <rect x="3.5" y="14.5" width="3.5" height="6" rx="1" />
      <rect x="17" y="14.5" width="3.5" height="6" rx="1" />
      <path d="M7 6.5h10M7 17.5h10M12 6.5v11" />
    </svg>
  ),
  doors: (p: P) => (
    <svg {...base(p)}>
      <path d="M5 20V9l6-5h8v16H5Z" />
      <path d="M5 11h14M15 14h2" />
    </svg>
  ),
  seats: (p: P) => (
    <svg {...base(p)}>
      <path d="M8 4.5h3a1 1 0 0 1 1 1V13h5a1.5 1.5 0 0 1 1.5 1.5V17H8.5A2.5 2.5 0 0 1 6 14.5V6.5a2 2 0 0 1 2-2Z" />
      <path d="M9 17v3M16 17v3" />
    </svg>
  ),
  color: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.1 0 1.7-.8 1.7-1.7 0-1.2-1-1.6-1-2.6 0-.9.7-1.5 1.6-1.5h2.2a3.5 3.5 0 0 0 3.5-3.5c0-4.3-3.6-7.7-8-7.7Z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10.5" cy="7.5" r="1" />
      <circle cx="15" cy="8" r="1" />
    </svg>
  ),
  check: (p: P) => (
    <svg {...base(p)}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ),
};

export type SpecIconName = keyof typeof SpecIcon;

"use client";

import Image from "next/image";
import { IconCar } from "@/components/icons";
import type { Car } from "@/types/car";
import { cn } from "@/lib/utils";

/** Miniature d'un véhicule du catalogue (ou pictogramme s'il n'existe plus). */
export function CarThumb({ car, className }: { car?: Car | null; className?: string }) {
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-xl bg-paper-deep", className)}>
      {car?.images[0] ? (
        <Image src={car.images[0]} alt="" fill sizes="160px" className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-muted">
          <IconCar className="h-6 w-6" />
        </span>
      )}
    </span>
  );
}

export function carTitle(car: Car) {
  return `${car.year} ${car.make} ${car.model}`;
}

/** Interrupteur accessible (préférences, alertes). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-blue/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
        checked ? "bg-blue" : "bg-line-strong",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-6" : "translate-x-1",
        )}
      />
    </button>
  );
}

export function SoonBadge({ label }: { label: string }) {
  return (
    <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[11px] font-semibold text-muted">{label}</span>
  );
}

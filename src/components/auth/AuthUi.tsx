"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { IconEye, IconEyeOff } from "@/components/icons";
import { AutivaLogo } from "@/components/layout/AutivaLogo";
import { useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/** Cadre commun des pages de connexion / inscription. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="px-4 py-10 sm:py-16">
      <div className={cn("animate-fade mx-auto w-full", wide ? "max-w-3xl" : "max-w-[440px]")}>
        <div className="rounded-3xl border border-line bg-white px-6 py-8 shadow-[0_24px_60px_-32px_rgba(15,23,42,0.28)] sm:px-10 sm:py-10">
          <div className="flex justify-center">
            <AutivaLogo size="md" />
          </div>
          <h1 className="mt-6 text-center font-display text-[1.6rem] leading-tight font-bold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle && (
            <p className="mx-auto mt-2 max-w-md text-center text-[15px] leading-relaxed text-muted">
              {subtitle}
            </p>
          )}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-[14.5px] text-muted">{footer}</div>}
      </div>
    </div>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  optional?: boolean;
};

export function Field({ label, error, hint, optional, className, ...input }: FieldProps) {
  const id = useId();
  const t = useT();
  const describedBy = [error ? `${id}-err` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink">
        {label}
        {optional && (
          <span className="ml-1 font-normal text-muted">({t.auth.fields.optional})</span>
        )}
      </label>
      {input.type === "password" ? (
        <PasswordInput id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      ) : (
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn("field", error && "border-red-400")}
          {...input}
        />
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-err`} message={error} />
    </div>
  );
}

function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("field pr-12", props["aria-invalid"] && "border-red-400")}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t.auth.fields.hide : t.auth.fields.show}
        aria-pressed={visible}
        className="absolute inset-y-0 right-1 my-auto flex h-9 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-blue/40 focus-visible:outline-none"
      >
        {visible ? <IconEyeOff className="h-[18px] w-[18px]" /> : <IconEye className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-[12.5px] font-medium text-red-600">
      {message}
    </p>
  );
}

/** Bandeau d'information ou d'erreur (lu par les lecteurs d'écran). */
export function Notice({
  tone = "error",
  children,
}: {
  tone?: "error" | "info" | "success";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-[14px] leading-relaxed",
        tone === "error" && "border-red-200 bg-red-50 text-red-700",
        tone === "info" && "border-blue/20 bg-blue-soft text-blue-deep",
        tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
    >
      {children}
    </div>
  );
}

export function AuthSpinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-6 text-[15px] text-muted">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-blue/20 border-t-blue" aria-hidden />
      {label}
    </div>
  );
}

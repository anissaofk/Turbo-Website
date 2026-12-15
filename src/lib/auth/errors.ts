import type { AuthError } from "@supabase/supabase-js";
import type { Dictionary } from "@/i18n/dictionaries";

/** Message traduit pour une erreur Supabase Auth (jamais le texte brut anglais). */
export function authErrorMessage(error: AuthError | Error | null, t: Dictionary): string {
  const e = t.auth.errors;
  if (!error) return e.generic;
  const code = "code" in error ? (error.code as string | undefined) : undefined;
  const status = "status" in error ? (error.status as number | undefined) : undefined;
  switch (code) {
    case "invalid_credentials":
      return e.invalidCredentials;
    case "weak_password":
      return e.passwordWeak;
    case "same_password":
      return e.samePassword;
    case "email_address_invalid":
    case "validation_failed":
      return e.email;
    case "user_banned":
      return e.banned;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return e.rateLimited;
  }
  if (status === 429) return e.rateLimited;
  if (error.name === "AuthRetryableFetchError" || status === 0) return e.network;
  return e.generic;
}

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const PHONE_RE = /^\+?[0-9 ().-]{7,20}$/;

/** Même règle que le serveur : 8 caractères, au moins une lettre et un chiffre. */
export function isStrongPassword(value: string) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /[0-9]/.test(value);
}

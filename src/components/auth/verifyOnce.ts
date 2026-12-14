import type { EmailOtpType } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/auth/client";

/*
 * Un lien de courriel ne peut être utilisé qu'une fois : en développement,
 * React monte les composants deux fois. On partage donc la même promesse.
 */
const pending = new Map<string, Promise<boolean>>();

export function verifyOnce(tokenHash: string, type: EmailOtpType): Promise<boolean> {
  const key = `${type}:${tokenHash}`;
  let p = pending.get(key);
  if (!p) {
    const supabase = getSupabase();
    p = supabase
      ? supabase.auth
          .verifyOtp({ token_hash: tokenHash, type })
          .then(({ error }) => !error)
          .catch(() => false)
      : Promise.resolve(false);
    pending.set(key, p);
  }
  return p;
}

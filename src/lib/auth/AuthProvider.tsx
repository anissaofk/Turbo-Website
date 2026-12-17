"use client";

import type { Session, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AUTH_ENABLED, getSupabase } from "./client";

export type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  locale: "fr" | "en" | "es";
  account_type: "individual" | "professional";
  avatar_url: string | null;
  created_at: string;
  notification_prefs: NotificationPrefs;
};

export type NotificationPrefs = {
  newListings: boolean;
  priceDrops: boolean;
  unavailable: boolean;
  messages: boolean;
  email: boolean;
};

export type OrgRole = "owner" | "manager" | "sales" | "inventory" | "accounting";
export type OrgVerification = "pending" | "verified" | "rejected" | "suspended";

/** Adhésion à une entreprise (les droits réels sont vérifiés par la base). */
export type Membership = {
  role: OrgRole;
  job_title: string | null;
  organization: {
    id: string;
    commercial_name: string;
    slug: string | null;
    kind: string;
    verification: OrgVerification;
    verification_note: string | null;
    logo_url: string | null;
  };
};

/** Niveau d'authentification : aal2 = double authentification validée. */
export type Mfa = { current: "aal1" | "aal2" | null; next: "aal1" | "aal2" | null };

export type AuthState = {
  /** disabled : aucun projet configuré ; loading : session en cours de lecture. */
  status: "disabled" | "loading" | "signedOut" | "signedIn";
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  memberships: Membership[];
  mfa: Mfa;
  /** Vrai juste après « Se déconnecter » (pas de redirection « connectez-vous »). */
  signedOutByUser: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

type Snapshot = Pick<AuthState, "status" | "user" | "profile" | "isAdmin" | "memberships" | "mfa" | "signedOutByUser">;

const SIGNED_OUT: Snapshot = {
  status: "signedOut",
  user: null,
  profile: null,
  isAdmin: false,
  memberships: [],
  mfa: { current: null, next: null },
  signedOutByUser: false,
};

async function loadSnapshot(session: Session | null): Promise<Snapshot> {
  const supabase = getSupabase();
  if (!supabase || !session) return SIGNED_OUT;
  const uid = session.user.id;
  const [profile, admin, members, aal] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
    supabase.from("platform_admins").select("user_id").eq("user_id", uid).maybeSingle(),
    supabase
      .from("organization_members")
      .select("role, job_title, organization:organizations(id, commercial_name, slug, kind, verification, verification_note, logo_url)")
      .eq("user_id", uid),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  return {
    status: "signedIn",
    user: session.user,
    profile: (profile.data as Profile | null) ?? null,
    isAdmin: Boolean(admin.data),
    memberships: ((members.data ?? []) as unknown as Membership[]).filter((m) => m.organization),
    mfa: {
      current: (aal.data?.currentLevel as Mfa["current"]) ?? null,
      next: (aal.data?.nextLevel as Mfa["next"]) ?? null,
    },
    signedOutByUser: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({
    ...SIGNED_OUT,
    status: AUTH_ENABLED ? "loading" : "disabled",
  }));

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let alive = true;
    let seq = 0;

    function sync(session: Session | null) {
      const id = ++seq;
      // Pas d'appel Supabase dans le rappel onAuthStateChange (verrou) : on diffère.
      window.setTimeout(() => {
        loadSnapshot(session)
          .catch(() => (session ? { ...SIGNED_OUT, status: "signedIn" as const, user: session.user } : SIGNED_OUT))
          .then((next) => {
            if (alive && id === seq) {
              setSnapshot((prev) =>
                next.status === "signedOut" && prev.signedOutByUser ? prev : next,
              );
            }
          });
      }, 0);
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      sync(session);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSnapshot({ ...SIGNED_OUT, signedOutByUser: true });
  }, []);

  const refresh = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    setSnapshot(await loadSnapshot(data.session));
  }, []);

  const value = useMemo(() => ({ ...snapshot, signOut, refresh }), [snapshot, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Prénom à afficher (profil, sinon métadonnées de l'inscription). */
export function displayName(state: Pick<AuthState, "profile" | "user">) {
  return (
    state.profile?.first_name ??
    (state.user?.user_metadata?.first_name as string | undefined) ??
    state.user?.email?.split("@")[0] ??
    ""
  );
}

export function initials(state: Pick<AuthState, "profile" | "user">) {
  const first = state.profile?.first_name ?? displayName(state);
  const last = state.profile?.last_name && state.profile.last_name !== "-" ? state.profile.last_name : "";
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "?";
}

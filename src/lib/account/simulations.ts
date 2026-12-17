"use client";

import { getSupabase } from "@/lib/auth/client";

/**
 * Mes simulations financières : enregistrées dans le compte (Supabase, table
 * financial_simulations, accès réservé au titulaire par RLS). Jamais
 * partagées avec les vendeurs ni les équipes professionnelles.
 */

export const SIM_TOOLS = ["financing", "lease", "tradein", "ownership", "compare", "capacity"] as const;
export type SimTool = (typeof SIM_TOOLS)[number];

export const SIM_PATH: Record<SimTool, string> = {
  financing: "/transparence-financiere/financement",
  lease: "/transparence-financiere/location",
  tradein: "/transparence-financiere/reprise",
  ownership: "/transparence-financiere/possession",
  compare: "/transparence-financiere/comparateur",
  capacity: "/transparence-financiere/capacite",
};

/** Chiffre clé affiché dans la liste ; calculé au moment de l'enregistrement */
export type SimMetric = "payment" | "monthlyBudget" | "equity" | "gap" | "price";
export interface SimSummary {
  metric: SimMetric;
  amount: number | null;
}

export interface Simulation {
  id: string;
  tool: SimTool;
  name: string;
  inputs: Record<string, unknown>;
  summary: Partial<SimSummary>;
  listing_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface SimulationDraft {
  tool: SimTool;
  name: string;
  inputs: Record<string, unknown>;
  summary: SimSummary;
  listingIds: string[];
}

const COLUMNS = "id, tool, name, inputs, summary, listing_ids, created_at, updated_at";

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("auth_disabled");
  return supabase;
}

export async function listSimulations(): Promise<Simulation[]> {
  const { data, error } = await client().from("financial_simulations").select(COLUMNS).order("updated_at", { ascending: false });
  if (error) throw error;
  return data as Simulation[];
}

export async function getSimulation(id: string): Promise<Simulation | null> {
  const { data, error } = await client().from("financial_simulations").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Simulation | null;
}

const row = (d: SimulationDraft) => ({
  name: d.name.trim().slice(0, 120),
  inputs: d.inputs,
  summary: d.summary,
  listing_ids: d.listingIds.slice(0, 3),
});

export async function createSimulation(d: SimulationDraft): Promise<Simulation> {
  const { data, error } = await client()
    .from("financial_simulations")
    .insert({ tool: d.tool, ...row(d) })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data as Simulation;
}

export async function updateSimulation(id: string, d: SimulationDraft): Promise<Simulation> {
  const { data, error } = await client().from("financial_simulations").update(row(d)).eq("id", id).select(COLUMNS).single();
  if (error) throw error;
  return data as Simulation;
}

export async function renameSimulation(id: string, name: string) {
  const { error } = await client().from("financial_simulations").update({ name: name.trim().slice(0, 120) }).eq("id", id);
  if (error) throw error;
}

export async function deleteSimulation(id: string) {
  const { error } = await client().from("financial_simulations").delete().eq("id", id);
  if (error) throw error;
}

export const isLimitError = (e: unknown) => (e as { message?: string } | null)?.message?.includes("simulation_limit") ?? false;

/* ------------------------------------------------------------------ */
/* Saisie mise de côté pendant la connexion                            */
/* ------------------------------------------------------------------ */

/*
 * Rien n'est « enregistré » sans compte : la saisie est seulement gardée sur
 * cet appareil le temps de se connecter (24 h au plus, effacée dès qu'elle
 * est reprise ou à la déconnexion), pour être enregistrée ensuite dans le compte.
 */
const DRAFT_KEY = "autiva-simulation-draft";
const DRAFT_TTL = 24 * 60 * 60 * 1000;

export function stashDraft(draft: SimulationDraft) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, at: Date.now() }));
  } catch {
    /* ignore */
  }
}

export function takeDraft(tool: SimTool): SimulationDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SimulationDraft & { at?: number };
    if (parsed.tool !== tool) return null;
    window.localStorage.removeItem(DRAFT_KEY);
    if (typeof parsed.at !== "number" || Date.now() - parsed.at > DRAFT_TTL) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

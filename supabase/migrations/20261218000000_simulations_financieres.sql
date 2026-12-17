-- ════════════════════════════════════════════════════════════════════
-- Autiva — Mes simulations financières
-- Simulations enregistrées par un particulier connecté (financement,
-- location, reprise, coût de possession, comparaison, capacité d'achat).
-- Données strictement privées : seul le titulaire y a accès. Aucune
-- politique ne les expose aux commerçants, aux équipes pro ni aux annonces.
-- ════════════════════════════════════════════════════════════════════

create table public.financial_simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tool text not null check (tool in ('financing', 'lease', 'tradein', 'ownership', 'compare', 'capacity')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Saisie du calculateur (rechargée telle quelle à l'ouverture)
  inputs jsonb not null check (jsonb_typeof(inputs) = 'object' and pg_column_size(inputs) <= 32768),
  -- Chiffre clé calculé au moment de l'enregistrement (affichage de la liste)
  summary jsonb not null default '{}' check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) <= 2048),
  -- Annonces Autiva concernées, le cas échéant
  listing_ids text[] not null default '{}' check (cardinality(listing_ids) <= 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index financial_simulations_user_idx on public.financial_simulations (user_id, updated_at desc);

-- Horodatage et plafond par compte (abus, stockage)
create or replace function public.guard_financial_simulation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.financial_simulations where user_id = new.user_id) >= 200 then
      raise exception 'simulation_limit' using errcode = 'P0001';
    end if;
    new.created_at := now();
  else
    new.user_id := old.user_id;
    new.tool := old.tool;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger financial_simulations_guard
  before insert or update on public.financial_simulations
  for each row execute function public.guard_financial_simulation();

alter table public.financial_simulations enable row level security;

create policy "simulations du titulaire" on public.financial_simulations
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.financial_simulations from anon;
revoke all on public.financial_simulations from authenticated;
grant select, insert, delete on public.financial_simulations to authenticated;
grant update (name, inputs, summary, listing_ids) on public.financial_simulations to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- Autiva — Comptes, phase 1 : profils, rôles de base, entreprises, journal.
-- Toutes les permissions sont vérifiées par la base (RLS), jamais par le
-- navigateur. Aucun rôle sensible ne peut être obtenu par l'inscription.
-- ════════════════════════════════════════════════════════════════════

-- ─── Types ──────────────────────────────────────────────────────────
create type public.account_type as enum ('individual', 'professional');
create type public.org_role as enum ('owner', 'manager', 'sales', 'inventory', 'accounting');
create type public.org_verification as enum ('pending', 'verified', 'rejected', 'suspended');
create type public.org_kind as enum (
  'dealer', 'independent', 'garage', 'inspection', 'rental', 'other'
);

-- ─── Profils ────────────────────────────────────────────────────────
-- account_type = type DEMANDÉ à l'inscription. Il n'accorde aucun droit :
-- les droits professionnels viennent uniquement d'une adhésion à une
-- entreprise vérifiée (organization_members).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 80),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 80),
  phone text check (phone is null or phone ~ '^\+?[0-9 ().-]{7,20}$'),
  locale text not null default 'fr' check (locale in ('fr', 'en', 'es')),
  account_type public.account_type not null default 'individual',
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  -- null : compte créé via Google/Apple, acceptation demandée à la 1re visite
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Administrateurs Autiva ─────────────────────────────────────────
-- Aucune politique d'écriture : ajout uniquement par SQL / console Supabase.
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by text not null default current_user
);

-- ─── Entreprises, établissements, employés ──────────────────────────
-- Création ouverte en phase 3 (inscription professionnelle) ; pour l'instant
-- aucune politique d'insertion côté client.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  kind public.org_kind not null,
  commercial_name text not null check (char_length(btrim(commercial_name)) between 1 and 160),
  legal_name text check (legal_name is null or char_length(legal_name) <= 200),
  neq text check (neq is null or neq ~ '^[0-9]{10}$'),
  dealer_permit text check (dealer_permit is null or char_length(dealer_permit) <= 40),
  website text check (website is null or char_length(website) <= 300),
  phone text check (phone is null or phone ~ '^\+?[0-9 ().-]{7,20}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  verification public.org_verification not null default 'pending',
  verified_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  address text check (address is null or char_length(address) <= 300),
  postal_code text check (postal_code is null or postal_code ~* '^[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]$'),
  city text check (city is null or char_length(city) <= 120),
  province text not null default 'QC' check (char_length(province) = 2),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  job_title text check (job_title is null or char_length(job_title) <= 120),
  -- null = tous les établissements de l'entreprise
  establishment_id uuid references public.establishments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members (user_id);
create index establishments_org_idx on public.establishments (organization_id);

-- ─── Journal des actions sensibles ──────────────────────────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_table text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_actor_idx on public.audit_log (actor_id, created_at desc);

-- ─── Fonctions d'autorisation (security definer : évitent la récursion RLS)
create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins where user_id = (select auth.uid())
  );
$$;

create or replace function public.org_role_of(org uuid)
returns public.org_role
language sql stable security definer set search_path = ''
as $$
  select m.role from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.organization_id = org
    and m.user_id = (select auth.uid())
    and o.verification = 'verified';
$$;

create or replace function public.is_org_member(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_platform_admin() from public, anon;
revoke execute on function public.org_role_of(uuid) from public, anon;
revoke execute on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.org_role_of(uuid) to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;

-- ─── Création du profil à l'inscription ─────────────────────────────
-- Les métadonnées viennent du navigateur : on les valide et on n'en garde
-- que les champs autorisés. Jamais de rôle admin ni d'entreprise ici.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested text := meta ->> 'account_type';
  loc text := meta ->> 'locale';
begin
  -- Comptes créés par un fournisseur externe (Google, Apple) : prénom/nom
  -- éventuellement absents, on retombe sur l'adresse courriel.
  insert into public.profiles (id, first_name, last_name, phone, locale, account_type, terms_accepted_at)
  values (
    new.id,
    coalesce(nullif(btrim(meta ->> 'first_name'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(btrim(meta ->> 'last_name'), ''), '-'),
    nullif(btrim(meta ->> 'phone'), ''),
    case when loc in ('fr', 'en', 'es') then loc else 'fr' end,
    case when requested = 'professional' then 'professional'::public.account_type
         else 'individual'::public.account_type end,
    case when (meta ->> 'terms_accepted') = 'true' then now() else null end
  );
  insert into public.audit_log (actor_id, action, target_table, target_id)
  values (new.id, 'account.created', 'profiles', new.id::text);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Le navigateur ne peut pas changer le type de compte ni la date d'acceptation.
-- Security INVOKER : current_user est alors le rôle réel de la requête.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.account_type is distinct from old.account_type
       or new.terms_accepted_at is distinct from old.terms_accepted_at
       or new.id is distinct from old.id
       or new.created_at is distinct from old.created_at then
      raise exception 'forbidden_column_update' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ─── RLS ────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.organizations enable row level security;
alter table public.establishments enable row level security;
alter table public.organization_members enable row level security;
alter table public.audit_log enable row level security;

-- Profils : chacun lit et modifie le sien ; un admin Autiva lit tout.
create policy "profil lisible par son titulaire" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_platform_admin()));
create policy "profil modifiable par son titulaire" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Admins : un utilisateur peut seulement savoir s'il l'est lui-même.
create policy "statut admin lisible par l'intéressé" on public.platform_admins
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Entreprises : visibles par leurs membres et les admins Autiva.
create policy "entreprise lisible par ses membres" on public.organizations
  for select to authenticated
  using ((select public.is_org_member(id)) or (select public.is_platform_admin()));
create policy "entreprise modifiable par son administrateur" on public.organizations
  for update to authenticated
  using ((select public.org_role_of(id)) = 'owner')
  with check ((select public.org_role_of(id)) = 'owner');

create policy "établissements lisibles par les membres" on public.establishments
  for select to authenticated
  using ((select public.is_org_member(organization_id)) or (select public.is_platform_admin()));

create policy "membres visibles au sein de l'entreprise" on public.organization_members
  for select to authenticated
  using ((select public.is_org_member(organization_id)) or (select public.is_platform_admin()));

-- Journal : chacun voit ses propres actions ; admins tout. Écriture serveur seulement.
create policy "journal lisible" on public.audit_log
  for select to authenticated
  using (actor_id = (select auth.uid()) or (select public.is_platform_admin()));

-- Colonnes sensibles des entreprises : jamais modifiables par le client.
revoke update on public.organizations from authenticated;
grant update (commercial_name, legal_name, website, phone, email) on public.organizations to authenticated;

-- Rien pour les visiteurs anonymes.
revoke all on public.profiles, public.platform_admins, public.organizations,
  public.establishments, public.organization_members, public.audit_log from anon;
revoke insert, delete on public.profiles from authenticated;
revoke insert, update, delete on public.platform_admins, public.organization_members,
  public.establishments, public.audit_log from authenticated;
revoke insert, delete on public.organizations from authenticated;

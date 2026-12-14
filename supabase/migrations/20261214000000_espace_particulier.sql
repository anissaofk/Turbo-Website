-- ════════════════════════════════════════════════════════════════════
-- Autiva — Comptes, phase 2 : espace particulier.
-- Favoris, recherches, comparaisons, annonces et photos, préférences,
-- export et suppression du compte. Chaque ligne appartient à son
-- propriétaire ; la base refuse tout le reste (RLS).
-- ════════════════════════════════════════════════════════════════════

-- ─── Préférences du profil ──────────────────────────────────────────
alter table public.profiles
  add column notification_prefs jsonb not null default
    '{"newListings": true, "priceDrops": true, "unavailable": true, "messages": true, "email": false}'::jsonb,
  add column alerts_seen_at timestamptz not null default now();

alter table public.profiles add constraint notification_prefs_shape check (
  jsonb_typeof(notification_prefs) = 'object'
  and notification_prefs ?& array['newListings', 'priceDrops', 'unavailable', 'messages', 'email']
);

-- ─── Favoris ────────────────────────────────────────────────────────
-- listing_id : identifiant d'une annonce du catalogue Autiva.
-- price_at_save : prix affiché au moment de l'ajout (évolution du prix).
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id text not null check (char_length(listing_id) between 1 and 120),
  price_at_save integer check (price_at_save is null or price_at_save between 0 and 10000000),
  -- Titre au moment de l'ajout : reste lisible si l'annonce est retirée.
  title text check (title is null or char_length(title) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ─── Recherches sauvegardées ────────────────────────────────────────
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  query text not null check (char_length(query) <= 2000),
  name text check (name is null or char_length(btrim(name)) between 1 and 120),
  alerts_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, query)
);
create index saved_searches_user_idx on public.saved_searches (user_id, created_at desc);

-- ─── Comparaisons sauvegardées ──────────────────────────────────────
create table public.saved_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  listing_ids text[] not null check (cardinality(listing_ids) between 2 and 4),
  created_at timestamptz not null default now()
);
create index saved_comparisons_user_idx on public.saved_comparisons (user_id, created_at desc);

-- ─── Annonces des utilisateurs ──────────────────────────────────────
create type public.listing_status as enum (
  'draft', 'pending', 'online', 'reserved', 'sold', 'paused', 'archived'
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Annonces d'entreprise : phase 3 (toujours null pour l'instant).
  organization_id uuid references public.organizations (id) on delete cascade,
  status public.listing_status not null default 'draft',
  -- Étape 1 : identification
  vin text check (vin is null or vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  year integer check (year is null or year between 1950 and extract(year from now())::int + 1),
  make text check (make is null or char_length(btrim(make)) between 1 and 60),
  model text check (model is null or char_length(btrim(model)) between 1 and 80),
  trim_level text check (trim_level is null or char_length(trim_level) <= 80),
  body_type text check (body_type is null or body_type in
    ('Berline', 'VUS', 'Compacte', 'Coupé', 'Familiale', 'Cabriolet', 'Sportive', 'Pick-up', 'Minifourgonnette')),
  -- Étape 2 : caractéristiques
  mileage_km integer check (mileage_km is null or mileage_km between 0 and 2000000),
  engine text check (engine is null or char_length(engine) <= 80),
  transmission text check (transmission is null or transmission in ('Manuelle', 'Automatique')),
  drivetrain text check (drivetrain is null or drivetrain in ('Traction avant', 'Propulsion', 'Intégral', '4x4')),
  power_hp integer check (power_hp is null or power_hp between 20 and 2500),
  fuel text check (fuel is null or fuel in ('Essence', 'Diesel', 'Hybride', 'Électrique')),
  exterior_color text check (exterior_color is null or char_length(exterior_color) <= 40),
  interior_color text check (interior_color is null or char_length(interior_color) <= 40),
  features text[] not null default '{}' check (cardinality(features) <= 60),
  -- Étape 3 : condition et historique (déclarés par le vendeur)
  condition text check (condition is null or condition in ('excellent', 'good', 'fair', 'needs_work')),
  accident_history text check (accident_history is null or accident_history in ('none', 'minor', 'major', 'unknown')),
  certified boolean not null default false,
  warranty text check (warranty is null or char_length(warranty) <= 300),
  maintenance_notes text check (maintenance_notes is null or char_length(maintenance_notes) <= 2000),
  -- Étape 4 : prix et description
  price integer check (price is null or price between 1 and 5000000),
  description text check (description is null or char_length(description) <= 5000),
  sale_terms text check (sale_terms is null or char_length(sale_terms) <= 1000),
  city text check (city is null or char_length(btrim(city)) between 1 and 120),
  postal_code text check (postal_code is null or postal_code ~* '^[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]$'),
  -- Suivi
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  published_at timestamptz,
  sold_at timestamptz
);
create index listings_owner_idx on public.listings (owner_id, updated_at desc);
create index listings_status_idx on public.listings (status);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Chemin dans le compartiment « listing-photos » : <owner>/<listing>/<fichier>
  path text not null unique check (char_length(path) <= 300),
  position integer not null default 0 check (position between 0 and 99),
  width integer check (width is null or width between 1 and 10000),
  height integer check (height is null or height between 1 and 10000),
  created_at timestamptz not null default now()
);
create index listing_photos_listing_idx on public.listing_photos (listing_id, position);

-- La photo doit être rangée dans le dossier de son propriétaire et de son annonce.
create or replace function public.check_listing_photo()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.listings l where l.id = new.listing_id and l.owner_id = new.owner_id
  ) then
    raise exception 'listing_not_owned' using errcode = '42501';
  end if;
  if split_part(new.path, '/', 1) <> new.owner_id::text
     or split_part(new.path, '/', 2) <> new.listing_id::text then
    raise exception 'invalid_photo_path' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.listing_photos where listing_id = new.listing_id) >= 20 then
    raise exception 'too_many_photos' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger listing_photos_check
  before insert or update on public.listing_photos
  for each row execute function public.check_listing_photo();

-- ─── Règles de statut des annonces (appliquées par la base) ─────────
-- Un utilisateur ne peut jamais mettre lui-même une annonce « en ligne » :
-- elle passe par « en attente de validation » (modération, phase 4).
create or replace function public.guard_listing()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  is_client boolean := current_user in ('authenticated', 'anon');
  missing text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if is_client and (new.status <> 'draft' or new.organization_id is not null
        or new.published_at is not null or new.sold_at is not null or new.submitted_at is not null) then
      raise exception 'forbidden_listing_insert' using errcode = '42501';
    end if;
    return new;
  end if;

  if is_client then
    if new.owner_id is distinct from old.owner_id
       or new.organization_id is distinct from old.organization_id
       or new.created_at is distinct from old.created_at
       or new.published_at is distinct from old.published_at then
      raise exception 'forbidden_column_update' using errcode = '42501';
    end if;

    if new.status is distinct from old.status then
      if not (
        (new.status = 'draft' and old.status in ('pending', 'paused'))
        or (new.status = 'pending' and old.status in ('draft', 'paused', 'archived'))
        or (new.status = 'paused' and old.status = 'online')
        or (new.status = 'online' and old.status = 'paused' and old.published_at is not null)
        or (new.status = 'sold' and old.status in ('online', 'paused', 'reserved', 'pending'))
        or (new.status = 'archived')
      ) then
        raise exception 'forbidden_status_change' using errcode = '42501';
      end if;
    end if;

    -- Toute modification du contenu d'une annonce en ligne (hors prix)
    -- la renvoie en validation.
    if old.status in ('online', 'paused') and new.status = old.status and (
         new.vin, new.year, new.make, new.model, new.trim_level, new.body_type,
         new.mileage_km, new.engine, new.transmission, new.drivetrain, new.power_hp,
         new.fuel, new.exterior_color, new.interior_color, new.features, new.condition,
         new.accident_history, new.certified, new.warranty, new.maintenance_notes,
         new.description, new.sale_terms, new.city, new.postal_code
       ) is distinct from (
         old.vin, old.year, old.make, old.model, old.trim_level, old.body_type,
         old.mileage_km, old.engine, old.transmission, old.drivetrain, old.power_hp,
         old.fuel, old.exterior_color, old.interior_color, old.features, old.condition,
         old.accident_history, old.certified, old.warranty, old.maintenance_notes,
         old.description, old.sale_terms, old.city, old.postal_code
       ) then
      new.status := 'pending';
    end if;
  end if;

  -- Soumission : champs obligatoires et au moins une photo.
  if new.status = 'pending' and old.status is distinct from 'pending' then
    if new.year is null then missing := missing || 'year'; end if;
    if new.make is null then missing := missing || 'make'; end if;
    if new.model is null then missing := missing || 'model'; end if;
    if new.mileage_km is null then missing := missing || 'mileage_km'; end if;
    if new.price is null then missing := missing || 'price'; end if;
    if new.city is null then missing := missing || 'city'; end if;
    if new.description is null or char_length(btrim(new.description)) < 20 then
      missing := missing || 'description';
    end if;
    if not exists (select 1 from public.listing_photos p where p.listing_id = new.id) then
      missing := missing || 'photos';
    end if;
    if cardinality(missing) > 0 then
      raise exception 'listing_incomplete:%', array_to_string(missing, ',') using errcode = '23514';
    end if;
    new.submitted_at := now();
  end if;

  if new.status = 'sold' and old.status is distinct from 'sold' then
    new.sold_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger listings_guard
  before insert or update on public.listings
  for each row execute function public.guard_listing();

-- ─── RLS ────────────────────────────────────────────────────────────
alter table public.favorites enable row level security;
alter table public.saved_searches enable row level security;
alter table public.saved_comparisons enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;

create policy "favoris du titulaire" on public.favorites
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "recherches du titulaire" on public.saved_searches
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "comparaisons du titulaire" on public.saved_comparisons
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "annonces lisibles" on public.listings
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_platform_admin()));
create policy "annonce créée par son titulaire" on public.listings
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and organization_id is null);
create policy "annonce modifiée par son titulaire" on public.listings
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "annonce supprimée par son titulaire" on public.listings
  for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "photos du titulaire" on public.listing_photos
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke all on public.favorites, public.saved_searches, public.saved_comparisons,
  public.listings, public.listing_photos from anon;

-- Les colonnes du profil modifiables par le client.
revoke update on public.profiles from authenticated;
grant update (first_name, last_name, phone, locale, avatar_url, notification_prefs, alerts_seen_at)
  on public.profiles to authenticated;

-- ─── Stockage des fichiers ──────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/webp']),
  ('listing-photos', 'listing-photos', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Chacun ne peut écrire que dans son propre dossier : <user_id>/...
create policy "avatar : lecture" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar : ajout" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar : remplacement" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "photos d'annonce : lecture" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos d'annonce : ajout" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos d'annonce : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─── Journal des actions sensibles ──────────────────────────────────
create or replace function public.log_listing_status()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_log (actor_id, action, target_table, target_id)
    values ((select auth.uid()), 'listing.deleted', 'listings', old.id::text);
    return old;
  end if;
  if new.status is distinct from old.status then
    insert into public.audit_log (actor_id, action, target_table, target_id, details)
    values ((select auth.uid()), 'listing.status', 'listings', new.id::text,
            jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end;
$$;
create trigger listings_log
  after update or delete on public.listings
  for each row execute function public.log_listing_status();

-- ─── Suppression du compte (Loi 25) ─────────────────────────────────
-- Les fichiers sont retirés par l'application avant l'appel ; la
-- suppression de l'utilisateur efface en cascade toutes ses données.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.audit_log (actor_id, action, target_table, target_id)
  values (null, 'account.deleted', 'profiles', uid::text);
  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

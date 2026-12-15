-- ════════════════════════════════════════════════════════════════════
-- Autiva — Refonte de la publication (vente de véhicules neufs et d'occasion)
-- Champs du formulaire en six étapes et compte vérifié avant soumission.
-- ════════════════════════════════════════════════════════════════════

alter table public.listings
  -- Étape 1 : neuf ou occasion
  add column is_new boolean not null default false,
  -- Étape 2 : caractéristiques complémentaires
  add column cylinders smallint check (cylinders is null or cylinders between 1 and 16),
  add column doors smallint check (doors is null or doors between 1 and 6),
  add column seats smallint check (seats is null or seats between 1 and 15),
  -- Étape 3 : statut du véhicule et rapport d'historique
  add column title_status text check (title_status is null or title_status in ('clean', 'rebuilt', 'salvage')),
  add column carfax_url text check (carfax_url is null or (
    char_length(carfax_url) <= 500
    and carfax_url ~* '^https://([a-z0-9-]+\.)*carfax\.(ca|com)(/|$)'
  )),
  -- Étape 5 : prix ferme ou négociable, préférences de contact
  add column price_negotiable boolean not null default false,
  add column contact_methods text[] not null default '{email}' check (
    cardinality(contact_methods) between 1 and 3
    and contact_methods <@ array['phone', 'sms', 'email']
  );

-- Compte vérifié : courriel confirmé et compte non suspendu.
create or replace function public.account_verified(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = uid
      and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now())
  );
$$;
revoke execute on function public.account_verified(uuid) from public, anon;
grant execute on function public.account_verified(uuid) to authenticated;

create or replace function public.guard_listing()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  is_client boolean := current_user in ('authenticated', 'anon');
  missing text[] := '{}';
begin
  if new.establishment_id is not null and not exists (
    select 1 from public.establishments e
    where e.id = new.establishment_id and e.organization_id = new.organization_id
  ) then
    raise exception 'invalid_establishment' using errcode = '22023';
  end if;
  if new.organization_id is null and new.stock_number is not null then
    raise exception 'stock_number_business_only' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    if is_client and (new.status <> 'draft' or new.published_at is not null
        or new.sold_at is not null or new.submitted_at is not null
        or new.moderation_note is not null) then
      raise exception 'forbidden_listing_insert' using errcode = '42501';
    end if;
    return new;
  end if;

  if is_client then
    if new.owner_id is distinct from old.owner_id
       or new.organization_id is distinct from old.organization_id
       or new.created_at is distinct from old.created_at
       or new.published_at is distinct from old.published_at
       or new.moderation_note is distinct from old.moderation_note then
      raise exception 'forbidden_column_update' using errcode = '42501';
    end if;

    if new.status is distinct from old.status then
      if not (
        (new.status = 'draft' and old.status in ('pending', 'paused'))
        or (new.status = 'pending' and old.status in ('draft', 'paused', 'archived'))
        or (new.status = 'paused' and old.status in ('online', 'reserved'))
        or (new.status = 'online' and old.status in ('paused', 'reserved') and old.published_at is not null)
        or (new.status = 'reserved' and old.status = 'online')
        or (new.status = 'sold' and old.status in ('online', 'paused', 'reserved', 'pending'))
        or (new.status = 'archived')
      ) then
        raise exception 'forbidden_status_change' using errcode = '42501';
      end if;
    end if;

    if old.status in ('online', 'paused', 'reserved') and new.status = old.status and (
         new.vin, new.year, new.make, new.model, new.trim_level, new.body_type,
         new.mileage_km, new.engine, new.transmission, new.drivetrain, new.power_hp,
         new.fuel, new.exterior_color, new.interior_color, new.features, new.condition,
         new.accident_history, new.certified, new.warranty, new.maintenance_notes,
         new.description, new.sale_terms, new.city, new.postal_code,
         new.is_new, new.cylinders, new.doors, new.seats, new.title_status, new.carfax_url
       ) is distinct from (
         old.vin, old.year, old.make, old.model, old.trim_level, old.body_type,
         old.mileage_km, old.engine, old.transmission, old.drivetrain, old.power_hp,
         old.fuel, old.exterior_color, old.interior_color, old.features, old.condition,
         old.accident_history, old.certified, old.warranty, old.maintenance_notes,
         old.description, old.sale_terms, old.city, old.postal_code,
         old.is_new, old.cylinders, old.doors, old.seats, old.title_status, old.carfax_url
       ) then
      new.status := 'pending';
    end if;
  end if;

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
    -- Compte vérifié : courriel confirmé (particulier, avec téléphone s'il est
    -- proposé comme moyen de contact) ou entreprise vérifiée.
    if new.organization_id is null then
      if not public.account_verified(new.owner_id) then
        raise exception 'account_unverified' using errcode = '42501';
      end if;
      if new.contact_methods && array['phone', 'sms'] and not exists (
        select 1 from public.profiles p where p.id = new.owner_id and p.phone is not null
      ) then
        raise exception 'contact_phone_missing' using errcode = '23514';
      end if;
    elsif not exists (
      select 1 from public.organizations o
      where o.id = new.organization_id and o.verification = 'verified'
    ) then
      -- Entreprise : la vérification par Autiva précède toute soumission.
      raise exception 'organization_unverified' using errcode = '42501';
    end if;
    new.submitted_at := now();
    -- Nouvelle soumission : l'ancien motif de refus ne s'applique plus.
    new.moderation_note := null;
  end if;

  if new.status = 'sold' and old.status is distinct from 'sold' then
    new.sold_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

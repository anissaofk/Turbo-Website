-- ════════════════════════════════════════════════════════════════════
-- Autiva — Comptes, phase 3 : Autiva Business.
-- Inscription professionnelle, vérification des entreprises, inventaire,
-- profil public, prospects (structure seulement) et statistiques réelles.
--
-- Principes :
--  • Les droits professionnels viennent uniquement d'une adhésion à une
--    entreprise VÉRIFIÉE par Autiva, et d'une session à double
--    authentification (aal2). Le type de compte n'accorde rien.
--  • Chaque entreprise ne voit que ses propres données (RLS).
-- ════════════════════════════════════════════════════════════════════

-- ─── Double authentification ────────────────────────────────────────
create or replace function public.mfa_verified()
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

-- Rôle dans une entreprise vérifiée, session aal2 : actions sensibles.
create or replace function public.org_role_of(org uuid)
returns public.org_role
language sql stable security definer set search_path = ''
as $$
  select m.role from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.organization_id = org
    and m.user_id = (select auth.uid())
    and o.verification = 'verified'
    and public.mfa_verified();
$$;

-- Rôle avant vérification (session aal2) : préparer le profil de l'entreprise.
create or replace function public.org_editor_role(org uuid)
returns public.org_role
language sql stable security definer set search_path = ''
as $$
  select m.role from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.organization_id = org
    and m.user_id = (select auth.uid())
    and o.verification in ('pending', 'verified')
    and public.mfa_verified();
$$;
revoke execute on function public.org_editor_role(uuid) from public, anon;
grant execute on function public.org_editor_role(uuid) to authenticated;

-- ─── Entreprises : profil public ────────────────────────────────────
alter table public.organizations
  add column slug text unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  add column description text check (description is null or char_length(description) <= 2000),
  add column logo_url text check (logo_url is null or char_length(logo_url) <= 500),
  add column cover_url text check (cover_url is null or char_length(cover_url) <= 500),
  add column services text[] not null default '{}' check (cardinality(services) <= 20),
  -- Motif communiqué par Autiva en cas de refus (phase 4).
  add column verification_note text check (verification_note is null or char_length(verification_note) <= 1000);

alter table public.establishments
  add column phone text check (phone is null or phone ~ '^\+?[0-9 ().-]{7,20}$'),
  add column email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- {"mon": ["09:00", "18:00"], ...} ; jour absent = fermé.
  add column hours jsonb not null default '{}'::jsonb check (jsonb_typeof(hours) = 'object'),
  add column is_main boolean not null default false;
create unique index establishments_one_main on public.establishments (organization_id) where is_main;

-- Les services proposés viennent d'une liste fermée (traduite à l'affichage).
alter table public.organizations add constraint organizations_services_known check (
  services <@ array['sales_new', 'sales_used', 'financing', 'trade_in', 'leasing', 'rental',
    'maintenance', 'repair', 'bodywork', 'inspection', 'tires', 'detailing', 'parts', 'delivery']
);

create or replace function public.make_slug(name text)
returns text
language sql immutable set search_path = ''
as $$
  select left(btrim(regexp_replace(
    lower(translate(name,
      'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝŸŒÆ',
      'aaaaaaceeeeiiiinooooouuuuyyoaaaaaaaceeeeiiiinooooouuuuyyoa')),
    '[^a-z0-9]+', '-', 'g'), '-'), 60);
$$;

-- ─── Inscription : création du profil et, pour un professionnel, de
-- l'entreprise (en attente de vérification), de son établissement
-- principal et de l'adhésion du responsable. Tout est revalidé ici.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested text := meta ->> 'account_type';
  loc text := meta ->> 'locale';
  biz jsonb := meta -> 'business';
  org_id uuid;
  base text;
  website text;
begin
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

  if requested = 'professional' then
    if biz is null or jsonb_typeof(biz) <> 'object' then
      raise exception 'business_required' using errcode = '22023';
    end if;
    if coalesce(biz ->> 'kind', '') not in ('dealer', 'independent', 'garage', 'inspection', 'rental', 'other')
       or char_length(btrim(coalesce(biz ->> 'commercial_name', ''))) not between 1 and 160
       or char_length(btrim(coalesce(biz ->> 'legal_name', ''))) not between 1 and 200
       or char_length(btrim(coalesce(biz ->> 'address', ''))) not between 3 and 300
       or char_length(btrim(coalesce(biz ->> 'city', ''))) not between 1 and 120
       or coalesce(biz ->> 'province', '') not in ('QC', 'ON', 'NB', 'NS', 'PE', 'NL', 'MB', 'SK', 'AB', 'BC', 'YT', 'NT', 'NU')
       or char_length(btrim(coalesce(biz ->> 'job_title', ''))) not between 1 and 120
       or coalesce(meta ->> 'terms_accepted', '') <> 'true' then
      raise exception 'business_invalid' using errcode = '22023';
    end if;
    website := nullif(btrim(biz ->> 'website'), '');
    if website is not null and website !~* '^https?://' then
      website := 'https://' || website;
    end if;
    base := public.make_slug(biz ->> 'commercial_name');
    if char_length(base) < 3 then base := 'entreprise'; end if;

    -- Les contraintes de la table (NEQ, téléphone, courriel, code postal)
    -- refusent toute valeur mal formée.
    insert into public.organizations (kind, commercial_name, legal_name, neq, dealer_permit,
      website, phone, email, created_by, slug)
    values (
      (biz ->> 'kind')::public.org_kind,
      btrim(biz ->> 'commercial_name'),
      btrim(biz ->> 'legal_name'),
      nullif(regexp_replace(coalesce(biz ->> 'neq', ''), '\s', '', 'g'), ''),
      nullif(btrim(biz ->> 'dealer_permit'), ''),
      website,
      btrim(biz ->> 'phone'),
      lower(btrim(biz ->> 'email')),
      new.id,
      base || '-' || substr(md5(random()::text || new.id::text), 1, 6)
    )
    returning id into org_id;

    insert into public.establishments (organization_id, name, address, postal_code, city, province, phone, email, is_main)
    values (org_id, btrim(biz ->> 'commercial_name'), btrim(biz ->> 'address'),
      upper(btrim(biz ->> 'postal_code')), btrim(biz ->> 'city'), biz ->> 'province',
      btrim(biz ->> 'phone'), lower(btrim(biz ->> 'email')), true);

    insert into public.organization_members (organization_id, user_id, role, job_title)
    values (org_id, new.id, 'owner', btrim(biz ->> 'job_title'));

    insert into public.audit_log (actor_id, action, target_table, target_id)
    values (new.id, 'organization.created', 'organizations', org_id::text);
  end if;
  return new;
end;
$$;

-- ─── Droits sur les entreprises ─────────────────────────────────────
-- L'identité légale (nom, raison sociale, NEQ, permis, type) et la
-- vérification ne sont jamais modifiables par le client.
drop policy "entreprise modifiable par son administrateur" on public.organizations;
create policy "profil d'entreprise modifiable par sa direction" on public.organizations
  for update to authenticated
  using ((select public.org_editor_role(id)) in ('owner', 'manager'))
  with check ((select public.org_editor_role(id)) in ('owner', 'manager'));
revoke update on public.organizations from authenticated;
grant update (description, logo_url, cover_url, services, website, phone, email)
  on public.organizations to authenticated;

create policy "établissements modifiables par la direction" on public.establishments
  for update to authenticated
  using ((select public.org_editor_role(organization_id)) in ('owner', 'manager'))
  with check ((select public.org_editor_role(organization_id)) in ('owner', 'manager'));
-- Établissements supplémentaires : entreprise vérifiée, administrateur seulement.
create policy "établissement ajouté par l'administrateur" on public.establishments
  for insert to authenticated
  with check ((select public.org_role_of(organization_id)) = 'owner' and not is_main);
create policy "établissement retiré par l'administrateur" on public.establishments
  for delete to authenticated
  using ((select public.org_role_of(organization_id)) = 'owner' and not is_main);
grant insert (organization_id, name, address, postal_code, city, province, phone, email, hours),
  delete on public.establishments to authenticated;
grant update (name, address, postal_code, city, province, phone, email, hours)
  on public.establishments to authenticated;

-- Le client voit son adhésion et celles de son entreprise, sans plus.
-- (Invitations d'employés : phase suivante, aucune écriture client.)

-- ─── Annonces d'entreprise (inventaire) ─────────────────────────────
alter table public.listings
  add column stock_number text check (stock_number is null or char_length(btrim(stock_number)) between 1 and 40),
  add column establishment_id uuid references public.establishments (id) on delete set null;
create unique index listings_org_stock on public.listings (organization_id, stock_number)
  where organization_id is not null and stock_number is not null;
create index listings_org_idx on public.listings (organization_id, updated_at desc) where organization_id is not null;

-- Qui peut gérer l'annonce : son titulaire (annonce personnelle) ou, pour
-- une annonce d'entreprise, l'administrateur, la direction et le
-- responsable de l'inventaire d'une entreprise vérifiée (session aal2).
create or replace function public.can_edit_listing(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.listings l
    where l.id = target and (
      (l.organization_id is null and l.owner_id = (select auth.uid()))
      or (l.organization_id is not null
          and public.org_role_of(l.organization_id) in ('owner', 'manager', 'inventory'))
    )
  );
$$;
create or replace function public.can_view_listing(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.listings l
    where l.id = target and (
      (l.organization_id is null and l.owner_id = (select auth.uid()))
      or (l.organization_id is not null and public.org_role_of(l.organization_id) is not null)
    )
  );
$$;
revoke execute on function public.can_edit_listing(uuid), public.can_view_listing(uuid) from public, anon;
grant execute on function public.can_edit_listing(uuid), public.can_view_listing(uuid) to authenticated;

drop policy "annonces lisibles" on public.listings;
drop policy "annonce créée par son titulaire" on public.listings;
drop policy "annonce modifiée par son titulaire" on public.listings;
drop policy "annonce supprimée par son titulaire" on public.listings;

create policy "annonces lisibles" on public.listings
  for select to authenticated
  using (
    (organization_id is null and owner_id = (select auth.uid()))
    or (organization_id is not null and (select public.org_role_of(organization_id)) is not null)
    or (select public.is_platform_admin())
  );
create policy "annonce créée" on public.listings
  for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and (
      organization_id is null
      or (select public.org_role_of(organization_id)) in ('owner', 'manager', 'inventory')
    )
  );
create policy "annonce modifiée" on public.listings
  for update to authenticated
  using (
    (organization_id is null and owner_id = (select auth.uid()))
    or (organization_id is not null and (select public.org_role_of(organization_id)) in ('owner', 'manager', 'inventory'))
  )
  with check (
    (organization_id is null and owner_id = (select auth.uid()))
    or (organization_id is not null and (select public.org_role_of(organization_id)) in ('owner', 'manager', 'inventory'))
  );
create policy "annonce supprimée" on public.listings
  for delete to authenticated
  using (
    (organization_id is null and owner_id = (select auth.uid()))
    or (organization_id is not null and (select public.org_role_of(organization_id)) in ('owner', 'manager'))
  );

-- Règles de statut : identiques pour les entreprises (jamais de mise en
-- ligne directe) ; l'établissement doit appartenir à l'entreprise.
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
        or new.sold_at is not null or new.submitted_at is not null) then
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
        or (new.status = 'paused' and old.status in ('online', 'reserved'))
        or (new.status = 'online' and old.status in ('paused', 'reserved') and old.published_at is not null)
        -- « Réservé » : un véhicule en ligne retenu par un client.
        or (new.status = 'reserved' and old.status = 'online')
        or (new.status = 'sold' and old.status in ('online', 'paused', 'reserved', 'pending'))
        or (new.status = 'archived')
      ) then
        raise exception 'forbidden_status_change' using errcode = '42501';
      end if;
    end if;

    -- Toute modification du contenu d'une annonce en ligne (hors prix,
    -- numéro de stock et établissement) la renvoie en validation.
    if old.status in ('online', 'paused', 'reserved') and new.status = old.status and (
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

-- ─── Photos des annonces d'entreprise ───────────────────────────────
-- Annonce personnelle : <titulaire>/<annonce>/<fichier>
-- Annonce d'entreprise : <entreprise>/<annonce>/<fichier>
create or replace function public.check_listing_photo()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  l record;
begin
  select owner_id, organization_id into l from public.listings where id = new.listing_id;
  if not found then
    raise exception 'listing_not_owned' using errcode = '42501';
  end if;
  if l.organization_id is null then
    if l.owner_id is distinct from new.owner_id then
      raise exception 'listing_not_owned' using errcode = '42501';
    end if;
    if split_part(new.path, '/', 1) <> new.owner_id::text then
      raise exception 'invalid_photo_path' using errcode = '22023';
    end if;
  elsif split_part(new.path, '/', 1) <> l.organization_id::text then
    raise exception 'invalid_photo_path' using errcode = '22023';
  end if;
  if split_part(new.path, '/', 2) <> new.listing_id::text then
    raise exception 'invalid_photo_path' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.listing_photos where listing_id = new.listing_id) >= 20 then
    raise exception 'too_many_photos' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop policy "photos du titulaire" on public.listing_photos;
create policy "photos lisibles" on public.listing_photos
  for select to authenticated
  using ((select public.can_view_listing(listing_id)));
create policy "photos ajoutées" on public.listing_photos
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.can_edit_listing(listing_id)));
create policy "photos réordonnées" on public.listing_photos
  for update to authenticated
  using ((select public.can_edit_listing(listing_id)))
  with check ((select public.can_edit_listing(listing_id)));
create policy "photos retirées" on public.listing_photos
  for delete to authenticated
  using ((select public.can_edit_listing(listing_id)));
revoke update on public.listing_photos from authenticated;
grant update (position) on public.listing_photos to authenticated;

-- Fichiers du compartiment « listing-photos » rangés sous un dossier
-- d'entreprise : <entreprise>/<annonce>/…
create or replace function public.can_access_org_listing_file(name text, editing boolean)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.listings l
    where l.id::text = split_part(name, '/', 2)
      and l.organization_id is not null
      and l.organization_id::text = split_part(name, '/', 1)
      and (case when editing
                then public.org_role_of(l.organization_id) in ('owner', 'manager', 'inventory')
                else public.org_role_of(l.organization_id) is not null end)
  );
$$;
revoke execute on function public.can_access_org_listing_file(text, boolean) from public, anon;
grant execute on function public.can_access_org_listing_file(text, boolean) to authenticated;

create policy "photos d'entreprise : lecture" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and (select public.can_access_org_listing_file(name, false)));
create policy "photos d'entreprise : ajout" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'listing-photos' and (select public.can_access_org_listing_file(name, true)));
create policy "photos d'entreprise : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'listing-photos' and (select public.can_access_org_listing_file(name, true)));

-- ─── Logos et photos de couverture (publics) ────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-media', 'org-media', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.can_edit_org_media(name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where o.id::text = split_part(name, '/', 1)
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'manager')
      and o.verification in ('pending', 'verified')
      and public.mfa_verified()
  );
$$;
revoke execute on function public.can_edit_org_media(text) from public, anon;
grant execute on function public.can_edit_org_media(text) to authenticated;

create policy "médias d'entreprise : lecture" on storage.objects
  for select to authenticated
  using (bucket_id = 'org-media' and (select public.can_edit_org_media(name)));
create policy "médias d'entreprise : ajout" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'org-media' and (select public.can_edit_org_media(name)));
create policy "médias d'entreprise : remplacement" on storage.objects
  for update to authenticated
  using (bucket_id = 'org-media' and (select public.can_edit_org_media(name)));
create policy "médias d'entreprise : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'org-media' and (select public.can_edit_org_media(name)));

-- ─── Prospects (structure seulement : aucune transmission pour l'instant)
create type public.lead_status as enum ('new', 'contacted', 'appointment', 'negotiation', 'won', 'lost');
create type public.lead_kind as enum ('availability', 'test_drive', 'information', 'financing', 'trade_in', 'other');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  establishment_id uuid references public.establishments (id) on delete set null,
  listing_id uuid references public.listings (id) on delete set null,
  kind public.lead_kind not null,
  status public.lead_status not null default 'new',
  -- Coordonnées transmises avec le consentement explicite du client.
  contact_name text not null check (char_length(btrim(contact_name)) between 1 and 160),
  contact_email text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text check (contact_phone is null or contact_phone ~ '^\+?[0-9 ().-]{7,20}$'),
  consent_at timestamptz not null,
  source text not null default 'autiva' check (char_length(source) <= 60),
  assigned_to uuid references auth.users (id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_org_idx on public.leads (organization_id, created_at desc);

alter table public.leads enable row level security;
-- Direction : tous les prospects ; conseiller : ceux qui lui sont attribués.
create policy "prospects lisibles" on public.leads
  for select to authenticated
  using (
    (select public.org_role_of(organization_id)) in ('owner', 'manager')
    or ((select public.org_role_of(organization_id)) = 'sales' and assigned_to = (select auth.uid()))
  );
create policy "prospects suivis" on public.leads
  for update to authenticated
  using (
    (select public.org_role_of(organization_id)) in ('owner', 'manager')
    or ((select public.org_role_of(organization_id)) = 'sales' and assigned_to = (select auth.uid()))
  )
  with check (
    (select public.org_role_of(organization_id)) in ('owner', 'manager')
    or ((select public.org_role_of(organization_id)) = 'sales' and assigned_to = (select auth.uid()))
  );
revoke all on public.leads from anon;
revoke insert, delete, update on public.leads from authenticated;
grant update (status, notes, assigned_to) on public.leads to authenticated;

-- ─── Statistiques : uniquement des événements réellement enregistrés ─
create type public.listing_event_type as enum ('impression', 'view', 'click', 'favorite', 'inquiry');

create table public.listing_events (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  type public.listing_event_type not null,
  created_at timestamptz not null default now()
);
create index listing_events_org_idx on public.listing_events (organization_id, created_at);
create index listing_events_listing_idx on public.listing_events (listing_id, type);

alter table public.listing_events enable row level security;
create policy "événements lisibles par la direction" on public.listing_events
  for select to authenticated
  using ((select public.org_role_of(organization_id)) in ('owner', 'manager'));
revoke all on public.listing_events from anon;
revoke insert, update, delete on public.listing_events from authenticated;

-- Enregistrement par le site public, seulement pour une annonce en ligne.
-- Branché lorsque les annonces des vendeurs apparaîtront dans la recherche.
create or replace function public.record_listing_event(target uuid, kind public.listing_event_type)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.listing_events (listing_id, organization_id, type)
  select l.id, l.organization_id, kind from public.listings l
  where l.id = target and l.status = 'online';
end;
$$;
revoke execute on function public.record_listing_event(uuid, public.listing_event_type) from public;
grant execute on function public.record_listing_event(uuid, public.listing_event_type) to anon, authenticated;

-- Indicateurs d'une entreprise sur une période (direction seulement).
create or replace function public.org_stats(org uuid, period_days integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  since timestamptz := date_trunc('day', now()) - make_interval(days => greatest(1, least(period_days, 365)) - 1);
  result jsonb;
begin
  -- coalesce : un non-membre (NULL) doit être refusé, NULL not in (...) ne l'est pas.
  if coalesce(public.org_role_of(org)::text, '') not in ('owner', 'manager') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with ev as (
    select * from public.listing_events where organization_id = org and created_at >= since
  ),
  totals as (
    select
      count(*) filter (where type = 'impression') as impressions,
      count(*) filter (where type = 'view') as views,
      count(*) filter (where type = 'click') as clicks,
      count(*) filter (where type = 'favorite') as favorites,
      count(*) filter (where type = 'inquiry') as inquiries
    from ev
  ),
  series as (
    select d::date as day,
      count(ev.*) filter (where ev.type = 'view') as views,
      count(ev.*) filter (where ev.type = 'favorite') as favorites,
      count(ev.*) filter (where ev.type = 'inquiry') as inquiries
    from generate_series(since, date_trunc('day', now()), interval '1 day') d
    left join ev on date_trunc('day', ev.created_at) = d
    group by d order by d
  ),
  per_listing as (
    select l.id, l.year, l.make, l.model, l.trim_level, l.stock_number,
      count(ev.*) filter (where ev.type = 'view') as views,
      count(ev.*) filter (where ev.type = 'favorite') as favorites,
      count(ev.*) filter (where ev.type = 'inquiry') as inquiries
    from public.listings l join ev on ev.listing_id = l.id
    group by l.id
  ),
  leads as (
    select
      count(*) as total,
      count(*) filter (where kind = 'availability') as availability,
      count(*) filter (where kind = 'test_drive') as test_drive,
      count(*) filter (where status = 'won') as won
    from public.leads where organization_id = org and created_at >= since
  )
  select jsonb_build_object(
    'since', since,
    'online', (select count(*) from public.listings where organization_id = org and status = 'online'),
    'sold', (select count(*) from public.listings where organization_id = org and status = 'sold' and sold_at >= since),
    'totals', (select to_jsonb(totals) from totals),
    'leads', (select to_jsonb(leads) from leads),
    'series', coalesce((select jsonb_agg(to_jsonb(series)) from series), '[]'::jsonb),
    'topViewed', coalesce((select jsonb_agg(to_jsonb(p)) from (select * from per_listing where views > 0 order by views desc limit 5) p), '[]'::jsonb),
    'topSaved', coalesce((select jsonb_agg(to_jsonb(p)) from (select * from per_listing where favorites > 0 order by favorites desc limit 5) p), '[]'::jsonb),
    'avgDaysOnline', (
      select round(avg(extract(epoch from (coalesce(sold_at, now()) - published_at)) / 86400)::numeric, 1)
      from public.listings
      where organization_id = org and published_at is not null and status in ('online', 'reserved', 'sold')
    )
  ) into result;
  return result;
end;
$$;
revoke execute on function public.org_stats(uuid, integer) from public, anon;
grant execute on function public.org_stats(uuid, integer) to authenticated;

-- Vues et favoris par véhicule (inventaire).
create or replace function public.org_listing_counts(org uuid)
returns table (listing_id uuid, views bigint, favorites bigint)
language sql stable security definer set search_path = ''
as $$
  select e.listing_id,
    count(*) filter (where e.type = 'view'),
    count(*) filter (where e.type = 'favorite')
  from public.listing_events e
  where e.organization_id = org and public.org_role_of(org) is not null
  group by e.listing_id;
$$;
revoke execute on function public.org_listing_counts(uuid) from public, anon;
grant execute on function public.org_listing_counts(uuid) to authenticated;

-- ─── Page publique d'une entreprise ─────────────────────────────────
-- Visible de tous seulement après la vérification ; les membres de
-- l'entreprise peuvent la prévisualiser avant.
create or replace function public.public_organization(p_slug text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id,
    'slug', o.slug,
    'kind', o.kind,
    'name', o.commercial_name,
    'description', o.description,
    'logo_url', o.logo_url,
    'cover_url', o.cover_url,
    'services', o.services,
    'website', o.website,
    'phone', o.phone,
    'email', o.email,
    'verified', o.verification = 'verified',
    'establishments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'name', e.name, 'address', e.address, 'postal_code', e.postal_code,
        'city', e.city, 'province', e.province, 'phone', e.phone, 'email', e.email,
        'hours', e.hours, 'is_main', e.is_main) order by e.is_main desc, e.name)
      from public.establishments e where e.organization_id = o.id), '[]'::jsonb),
    'listings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'year', l.year, 'make', l.make, 'model', l.model, 'trim_level', l.trim_level,
        'price', l.price, 'mileage_km', l.mileage_km, 'city', l.city,
        'cover', (select p.path from public.listing_photos p where p.listing_id = l.id order by p.position limit 1))
        order by l.published_at desc)
      from public.listings l where l.organization_id = o.id and l.status = 'online'), '[]'::jsonb)
  )
  from public.organizations o
  where o.slug = p_slug
    and (o.verification = 'verified' or public.is_org_member(o.id));
$$;
revoke execute on function public.public_organization(text) from public;
grant execute on function public.public_organization(text) to anon, authenticated;

-- Photos des annonces en ligne : lisibles par tous.
create or replace function public.is_public_listing_file(name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.listing_photos p
    join public.listings l on l.id = p.listing_id
    where p.path = name and l.status = 'online'
  );
$$;
revoke execute on function public.is_public_listing_file(text) from public;
grant execute on function public.is_public_listing_file(text) to anon, authenticated;
create policy "photos des annonces en ligne : lecture" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'listing-photos' and (select public.is_public_listing_file(name)));

-- ─── Journal ────────────────────────────────────────────────────────
create or replace function public.log_organization_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_log (actor_id, action, target_table, target_id)
  values ((select auth.uid()), 'organization.updated', 'organizations', new.id::text);
  return new;
end;
$$;
create trigger organizations_log
  after update on public.organizations
  for each row execute function public.log_organization_update();

-- Le journal d'une entreprise est lisible par son administrateur.
create policy "journal de l'entreprise" on public.audit_log
  for select to authenticated
  using (
    target_table = 'organizations'
    and (select public.org_role_of(case when target_table = 'organizations' then target_id::uuid end)) = 'owner'
  );

-- ─── Suppression du compte : données d'entreprise ───────────────────
-- Un administrateur d'entreprise qui a des collègues doit d'abord
-- transmettre l'administration (refus explicite). S'il est seul, son
-- entreprise est supprimée avec lui. Les annonces d'entreprise créées par
-- un employé restent à l'entreprise.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  m record;
  heir uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  for m in select organization_id, role from public.organization_members where user_id = uid loop
    if m.role = 'owner' and exists (
      select 1 from public.organization_members
      where organization_id = m.organization_id and user_id <> uid
    ) and not exists (
      select 1 from public.organization_members
      where organization_id = m.organization_id and user_id <> uid and role = 'owner'
    ) then
      raise exception 'owner_has_members' using errcode = '42501';
    end if;
    select user_id into heir from public.organization_members
      where organization_id = m.organization_id and user_id <> uid
      order by (role = 'owner') desc, created_at limit 1;
    if heir is null then
      delete from public.organizations where id = m.organization_id;
    else
      update public.listings set owner_id = heir where organization_id = m.organization_id and owner_id = uid;
      update public.listing_photos set owner_id = heir
        where owner_id = uid and listing_id in (select id from public.listings where organization_id = m.organization_id);
    end if;
  end loop;
  insert into public.audit_log (actor_id, action, target_table, target_id)
  values (null, 'account.deleted', 'profiles', uid::text);
  delete from auth.users where id = uid;
end;
$$;

-- ─── Équipe : noms des collègues (les profils restent privés) ───────
-- Direction de l'entreprise seulement ; courriel visible de la direction.
create or replace function public.org_team(org uuid)
returns table (user_id uuid, first_name text, last_name text, email text,
  role public.org_role, job_title text, joined_at timestamptz, is_me boolean)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, p.first_name, p.last_name, u.email::text, m.role, m.job_title,
    m.created_at, m.user_id = (select auth.uid())
  from public.organization_members m
  join public.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.organization_id = org
    and public.org_editor_role(org) in ('owner', 'manager')
  order by (m.role = 'owner') desc, m.created_at;
$$;
revoke execute on function public.org_team(uuid) from public, anon;
grant execute on function public.org_team(uuid) to authenticated;

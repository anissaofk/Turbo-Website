-- ════════════════════════════════════════════════════════════════════
-- Autiva — Comptes, phase 4 : administration interne.
-- Gestion des utilisateurs, vérification des entreprises, modération des
-- annonces, permissions des administrateurs, journal.
--
-- Principes :
--  • Aucun accès administrateur depuis l'inscription publique. Le premier
--    super-administrateur est désigné uniquement en SQL (console Supabase) :
--      insert into public.platform_admins (user_id, role)
--      select id, 'superadmin' from auth.users where email = '<courriel>';
--  • Les droits d'administration exigent une session à double
--    authentification (aal2) ; toutes les décisions passent par des
--    fonctions serveur qui vérifient le rôle et journalisent l'action.
--  • Trois rôles : superadmin (tout, dont les permissions), moderator
--    (décisions sur entreprises, annonces et comptes), support (lecture).
-- ════════════════════════════════════════════════════════════════════

create type public.admin_role as enum ('superadmin', 'moderator', 'support');

alter table public.platform_admins
  add column role public.admin_role not null default 'support';

alter table public.organizations
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users (id) on delete set null;

-- Motif communiqué au vendeur quand une annonce est refusée ou retirée.
alter table public.listings
  add column moderation_note text check (moderation_note is null or char_length(moderation_note) <= 1000);

-- ─── Rôle d'administration (session aal2 seulement) ─────────────────
create or replace function public.admin_role()
returns public.admin_role
language sql stable security definer set search_path = ''
as $$
  select a.role from public.platform_admins a
  where a.user_id = (select auth.uid()) and public.mfa_verified();
$$;
revoke execute on function public.admin_role() from public, anon;
grant execute on function public.admin_role() to authenticated;

-- Toutes les politiques existantes « … ou admin » exigent désormais aal2.
create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.admin_role() is not null;
$$;

create or replace function public.require_admin(allowed public.admin_role[])
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  r public.admin_role := public.admin_role();
begin
  if r is null or not (r = any (allowed)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (select auth.uid());
end;
$$;
revoke execute on function public.require_admin(public.admin_role[]) from public, anon;

-- Toujours au moins un super-administrateur (aussi à la suppression du compte).
create or replace function public.guard_platform_admins()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'superadmin'
     and (tg_op = 'DELETE' or new.role is distinct from 'superadmin')
     and not exists (
       select 1 from public.platform_admins
       where role = 'superadmin' and user_id <> old.user_id
     ) then
    raise exception 'last_superadmin' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger platform_admins_guard
  before update or delete on public.platform_admins
  for each row execute function public.guard_platform_admins();

-- ─── Accès en lecture aux photos pour la modération ─────────────────
create policy "photos : lecture par l'administration" on public.listing_photos
  for select to authenticated
  using ((select public.is_platform_admin()));
create policy "fichiers d'annonce : lecture par l'administration" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and (select public.is_platform_admin()));

-- ─── Visibilité publique : jamais pour une entreprise non vérifiée ──
create or replace function public.is_public_listing_file(name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.listing_photos p
    join public.listings l on l.id = p.listing_id
    left join public.organizations o on o.id = l.organization_id
    where p.path = name and l.status = 'online'
      and (l.organization_id is null or o.verification = 'verified')
  );
$$;

create or replace function public.record_listing_event(target uuid, kind public.listing_event_type)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.listing_events (listing_id, organization_id, type)
  select l.id, l.organization_id, kind from public.listings l
  left join public.organizations o on o.id = l.organization_id
  where l.id = target and l.status = 'online'
    and (l.organization_id is null or o.verification = 'verified');
end;
$$;

-- ─── Règles des annonces : le motif de modération est réservé à Autiva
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

-- ═══ Fonctions d'administration ════════════════════════════════════

-- Rôle de la personne connectée (pour l'interface ; null si aal1).
create or replace function public.admin_me()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('role', public.admin_role());
$$;
revoke execute on function public.admin_me() from public, anon;
grant execute on function public.admin_me() to authenticated;

-- ─── Vue d'ensemble : files d'attente réelles ───────────────────────
create or replace function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return jsonb_build_object(
    'orgs_pending', (select count(*) from public.organizations where verification = 'pending'),
    'orgs_verified', (select count(*) from public.organizations where verification = 'verified'),
    'orgs_blocked', (select count(*) from public.organizations where verification in ('rejected', 'suspended')),
    'listings_pending', (select count(*) from public.listings where status = 'pending'),
    'listings_online', (select count(*) from public.listings where status = 'online'),
    'users_total', (select count(*) from auth.users),
    'users_suspended', (select count(*) from auth.users where banned_until > now()),
    'users_new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days')
  );
end;
$$;

-- ─── Entreprises ────────────────────────────────────────────────────
create or replace function public.admin_organizations(p_status text default null, p_search text default null)
returns table (
  id uuid, commercial_name text, legal_name text, kind public.org_kind, neq text,
  dealer_permit text, city text, verification public.org_verification,
  verification_note text, created_at timestamptz, reviewed_at timestamptz,
  owner_name text, owner_email text, members integer, listings integer, slug text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return query
  select o.id, o.commercial_name, o.legal_name, o.kind, o.neq, o.dealer_permit,
         (select e.city from public.establishments e where e.organization_id = o.id order by e.is_main desc limit 1),
         o.verification, o.verification_note, o.created_at, o.reviewed_at,
         (select btrim(p.first_name || ' ' || p.last_name) from public.organization_members m
            join public.profiles p on p.id = m.user_id
            where m.organization_id = o.id and m.role = 'owner' order by m.created_at limit 1),
         (select u.email::text from public.organization_members m
            join auth.users u on u.id = m.user_id
            where m.organization_id = o.id and m.role = 'owner' order by m.created_at limit 1),
         (select count(*)::int from public.organization_members m where m.organization_id = o.id),
         (select count(*)::int from public.listings l where l.organization_id = o.id),
         o.slug
  from public.organizations o
  where (p_status is null or o.verification::text = p_status)
    and (q is null or o.commercial_name ilike '%' || q || '%' or o.legal_name ilike '%' || q || '%'
         or o.neq = q or o.email ilike '%' || q || '%')
  order by (o.verification = 'pending') desc, o.created_at desc
  limit 200;
end;
$$;

create or replace function public.admin_organization(org uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  select jsonb_build_object(
    'org', to_jsonb(o) - 'reviewed_by',
    'reviewer', (select u.email from auth.users u where u.id = o.reviewed_by),
    'establishments', coalesce((select jsonb_agg(to_jsonb(e) order by e.is_main desc, e.name)
                                from public.establishments e where e.organization_id = o.id), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'role', m.role, 'job_title', m.job_title, 'joined_at', m.created_at,
        'name', btrim(p.first_name || ' ' || p.last_name), 'email', u.email, 'phone', p.phone,
        'email_confirmed', u.email_confirmed_at is not null,
        'mfa', exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'))
        order by (m.role = 'owner') desc, m.created_at)
      from public.organization_members m
      join auth.users u on u.id = m.user_id
      join public.profiles p on p.id = m.user_id
      where m.organization_id = o.id), '[]'::jsonb),
    'listings', coalesce((select jsonb_object_agg(s, n) from (
        select l.status::text s, count(*) n from public.listings l
        where l.organization_id = o.id group by l.status) c), '{}'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'details', a.details,
                                          'actor', (select u.email from auth.users u where u.id = a.actor_id))
                       order by a.created_at desc)
      from (select * from public.audit_log a
            where a.target_table = 'organizations' and a.target_id = o.id::text
            order by a.created_at desc limit 20) a), '[]'::jsonb)
  ) into result
  from public.organizations o where o.id = org;
  if result is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

-- Transitions permises :
--   pending → verified | rejected      rejected → pending | verified
--   verified → suspended               suspended → verified
create or replace function public.admin_review_organization(org uuid, decision public.org_verification, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.require_admin(array['superadmin', 'moderator']::public.admin_role[]);
  cur public.org_verification;
  clean text := nullif(btrim(coalesce(note, '')), '');
begin
  select verification into cur from public.organizations where id = org for update;
  if cur is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not (
    (cur = 'pending' and decision in ('verified', 'rejected'))
    or (cur = 'rejected' and decision in ('pending', 'verified'))
    or (cur = 'verified' and decision = 'suspended')
    or (cur = 'suspended' and decision = 'verified')
  ) then
    raise exception 'invalid_transition' using errcode = '22023';
  end if;
  if decision in ('rejected', 'suspended') and (clean is null or char_length(clean) < 10) then
    raise exception 'note_required' using errcode = '22023';
  end if;
  if clean is not null and char_length(clean) > 1000 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;

  update public.organizations set
    verification = decision,
    verified_at = case when decision = 'verified' then coalesce(verified_at, now()) else verified_at end,
    verification_note = case when decision in ('rejected', 'suspended') then clean else null end,
    reviewed_at = now(),
    reviewed_by = actor,
    updated_at = now()
  where id = org;

  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, 'organization.verification', 'organizations', org::text,
          jsonb_build_object('from', cur, 'to', decision, 'note', clean));
end;
$$;

-- ─── Annonces ───────────────────────────────────────────────────────
create or replace function public.admin_listings(p_status public.listing_status default 'pending', p_search text default null)
returns table (
  id uuid, status public.listing_status, year integer, make text, model text, trim_level text,
  price integer, mileage_km integer, city text, vin text, stock_number text,
  submitted_at timestamptz, published_at timestamptz, updated_at timestamptz,
  moderation_note text, owner_name text, owner_email text,
  organization_id uuid, organization_name text, organization_verification public.org_verification,
  photos integer, cover text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return query
  select l.id, l.status, l.year, l.make, l.model, l.trim_level, l.price, l.mileage_km, l.city,
         l.vin, l.stock_number, l.submitted_at, l.published_at, l.updated_at, l.moderation_note,
         btrim(p.first_name || ' ' || p.last_name), u.email::text,
         l.organization_id, o.commercial_name, o.verification,
         (select count(*)::int from public.listing_photos ph where ph.listing_id = l.id),
         (select ph.path from public.listing_photos ph where ph.listing_id = l.id order by ph.position limit 1)
  from public.listings l
  join auth.users u on u.id = l.owner_id
  left join public.profiles p on p.id = l.owner_id
  left join public.organizations o on o.id = l.organization_id
  where (p_status is null or l.status = p_status)
    and (q is null or concat_ws(' ', l.year, l.make, l.model, l.trim_level, l.vin, l.stock_number,
                                o.commercial_name, u.email) ilike '%' || q || '%')
  order by case when l.status = 'pending' then l.submitted_at end asc nulls last, l.updated_at desc
  limit 200;
end;
$$;

-- approve : en attente → en ligne
-- reject  : en attente → brouillon, avec motif
-- remove  : en ligne / réservée / en pause → brouillon, avec motif (retrait)
create or replace function public.admin_moderate_listing(target uuid, decision text, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.require_admin(array['superadmin', 'moderator']::public.admin_role[]);
  l record;
  clean text := nullif(btrim(coalesce(note, '')), '');
begin
  select li.status, li.organization_id, o.verification into l
  from public.listings li left join public.organizations o on o.id = li.organization_id
  where li.id = target for update of li;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if decision = 'approve' then
    if l.status <> 'pending' then
      raise exception 'invalid_transition' using errcode = '22023';
    end if;
    if l.organization_id is not null and l.verification is distinct from 'verified' then
      raise exception 'organization_not_verified' using errcode = '22023';
    end if;
    update public.listings set status = 'online', published_at = coalesce(published_at, now()),
      moderation_note = null, updated_at = now() where id = target;
  elsif decision in ('reject', 'remove') then
    if (decision = 'reject' and l.status <> 'pending')
       or (decision = 'remove' and l.status not in ('online', 'reserved', 'paused')) then
      raise exception 'invalid_transition' using errcode = '22023';
    end if;
    if clean is null or char_length(clean) < 10 then
      raise exception 'note_required' using errcode = '22023';
    end if;
    if char_length(clean) > 1000 then
      raise exception 'note_too_long' using errcode = '22023';
    end if;
    update public.listings set status = 'draft', moderation_note = clean, updated_at = now() where id = target;
  else
    raise exception 'invalid_decision' using errcode = '22023';
  end if;

  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, 'listing.moderation', 'listings', target::text,
          jsonb_build_object('decision', decision, 'from', l.status, 'note', clean));
end;
$$;

-- ─── Utilisateurs ───────────────────────────────────────────────────
create or replace function public.admin_users(p_filter text default 'all', p_search text default null, p_offset integer default 0)
returns table (
  id uuid, email text, first_name text, last_name text, account_type public.account_type,
  created_at timestamptz, last_sign_in_at timestamptz, email_confirmed boolean,
  suspended boolean, mfa boolean, organizations text, admin public.admin_role,
  listings integer, total bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return query
  select u.id, u.email::text, p.first_name, p.last_name, p.account_type,
         u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
         coalesce(u.banned_until > now(), false),
         exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
         (select string_agg(o.commercial_name, ', ' order by o.commercial_name)
            from public.organization_members m join public.organizations o on o.id = m.organization_id
            where m.user_id = u.id),
         a.role,
         (select count(*)::int from public.listings l where l.owner_id = u.id and l.organization_id is null),
         count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.platform_admins a on a.user_id = u.id
  where (q is null or u.email ilike '%' || q || '%'
         or (coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')) ilike '%' || q || '%')
    and case coalesce(p_filter, 'all')
          when 'individual' then p.account_type = 'individual' and a.user_id is null
          when 'professional' then exists (select 1 from public.organization_members m where m.user_id = u.id)
          when 'admin' then a.user_id is not null
          when 'suspended' then coalesce(u.banned_until > now(), false)
          when 'unconfirmed' then u.email_confirmed_at is null
          else true end
  order by u.created_at desc
  offset greatest(0, coalesce(p_offset, 0)) limit 50;
end;
$$;

-- Suspension : bloque la connexion et ferme toutes les sessions ouvertes.
-- (Date lointaine plutôt que « infinity », que le service d'authentification ne lit pas.)
create or replace function public.admin_set_user_suspended(target uuid, suspend boolean, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.require_admin(array['superadmin', 'moderator']::public.admin_role[]);
  clean text := nullif(btrim(coalesce(note, '')), '');
begin
  if target = actor then
    raise exception 'cannot_target_self' using errcode = '42501';
  end if;
  if exists (select 1 from public.platform_admins where user_id = target) then
    raise exception 'cannot_target_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = target) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if suspend and (clean is null or char_length(clean) < 10) then
    raise exception 'note_required' using errcode = '22023';
  end if;
  if clean is not null and char_length(clean) > 1000 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;

  update auth.users set banned_until = case when suspend then now() + interval '100 years' else null end
  where id = target;
  if suspend then
    delete from auth.sessions where user_id = target;
  end if;

  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, case when suspend then 'user.suspended' else 'user.reinstated' end,
          'profiles', target::text, jsonb_build_object('note', clean));
end;
$$;

-- ─── Permissions des administrateurs (super-administrateur) ─────────
create or replace function public.admin_team()
returns table (user_id uuid, email text, name text, role public.admin_role,
               granted_at timestamptz, mfa boolean, is_me boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return query
  select a.user_id, u.email::text, btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
         a.role, a.granted_at,
         exists (select 1 from auth.mfa_factors f where f.user_id = a.user_id and f.status = 'verified'),
         a.user_id = (select auth.uid())
  from public.platform_admins a
  join auth.users u on u.id = a.user_id
  left join public.profiles p on p.id = a.user_id
  order by (a.role = 'superadmin') desc, a.granted_at;
end;
$$;

-- Le compte doit exister, avoir confirmé son courriel et n'appartenir à
-- aucune entreprise (l'administration reste séparée des comptes pro).
create or replace function public.admin_set_role(p_email text, p_role public.admin_role)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.require_admin(array['superadmin']::public.admin_role[]);
  target uuid;
  confirmed boolean;
  banned boolean;
  previous public.admin_role;
begin
  select u.id, u.email_confirmed_at is not null, coalesce(u.banned_until > now(), false)
    into target, confirmed, banned
  from auth.users u where lower(u.email) = lower(btrim(p_email));
  if target is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  if target = actor then
    raise exception 'cannot_target_self' using errcode = '42501';
  end if;
  if not confirmed or banned then
    raise exception 'user_not_eligible' using errcode = '22023';
  end if;
  if exists (select 1 from public.organization_members where user_id = target) then
    raise exception 'user_is_professional' using errcode = '22023';
  end if;

  select role into previous from public.platform_admins where user_id = target;
  insert into public.platform_admins (user_id, role, granted_by)
  values (target, p_role, actor::text)
  on conflict (user_id) do update set role = excluded.role;

  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, 'admin.role', 'platform_admins', target::text,
          jsonb_build_object('from', previous, 'to', p_role));
end;
$$;

create or replace function public.admin_revoke(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.require_admin(array['superadmin']::public.admin_role[]);
  previous public.admin_role;
begin
  if target = actor then
    raise exception 'cannot_target_self' using errcode = '42501';
  end if;
  delete from public.platform_admins where user_id = target returning role into previous;
  if previous is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, 'admin.revoked', 'platform_admins', target::text, jsonb_build_object('from', previous));
end;
$$;

-- ─── Journal ────────────────────────────────────────────────────────
create or replace function public.admin_audit(p_prefix text default null, p_offset integer default 0)
returns table (id bigint, created_at timestamptz, action text, target_table text,
               target_id text, target_label text, details jsonb, actor_email text, total bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_admin(array['superadmin', 'moderator', 'support']::public.admin_role[]);
  return query
  select a.id, a.created_at, a.action, a.target_table, a.target_id,
         -- Libellé lisible de la cible (compte, entreprise ou annonce), si elle existe encore.
         case a.target_table
           when 'organizations' then (select o.commercial_name from public.organizations o where o.id::text = a.target_id)
           when 'listings' then (select concat_ws(' ', l.year, l.make, l.model) from public.listings l where l.id::text = a.target_id)
           when 'profiles' then (select t.email::text from auth.users t where t.id::text = a.target_id)
           when 'platform_admins' then (select t.email::text from auth.users t where t.id::text = a.target_id)
         end,
         a.details, u.email::text, count(*) over ()
  from public.audit_log a
  left join auth.users u on u.id = a.actor_id
  where p_prefix is null or a.action like p_prefix || '%'
  order by a.created_at desc
  offset greatest(0, coalesce(p_offset, 0)) limit 50;
end;
$$;

-- Exécution : jamais anonyme ; chaque fonction vérifie le rôle elle-même.
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.admin_overview()',
    'public.admin_organizations(text, text)',
    'public.admin_organization(uuid)',
    'public.admin_review_organization(uuid, public.org_verification, text)',
    'public.admin_listings(public.listing_status, text)',
    'public.admin_moderate_listing(uuid, text, text)',
    'public.admin_users(text, text, integer)',
    'public.admin_set_user_suspended(uuid, boolean, text)',
    'public.admin_team()',
    'public.admin_set_role(text, public.admin_role)',
    'public.admin_revoke(uuid)',
    'public.admin_audit(text, integer)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- Le journal « profil modifié » ne couvre que le profil, pas les décisions
-- d'Autiva (déjà journalisées avec leur auteur et leur motif).
create or replace function public.log_organization_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.commercial_name, new.legal_name, new.neq, new.dealer_permit, new.website, new.phone,
      new.email, new.description, new.logo_url, new.cover_url, new.services)
     is distinct from
     (old.commercial_name, old.legal_name, old.neq, old.dealer_permit, old.website, old.phone,
      old.email, old.description, old.logo_url, old.cover_url, old.services) then
    insert into public.audit_log (actor_id, action, target_table, target_id)
    values ((select auth.uid()), 'organization.updated', 'organizations', new.id::text);
  end if;
  return new;
end;
$$;

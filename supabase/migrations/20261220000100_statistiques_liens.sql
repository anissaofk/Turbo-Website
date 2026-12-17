-- Indicateurs d'une entreprise : ajoute les clics vers son site, vers les
-- annonces d'origine et sur le téléphone (fichier séparé : les nouvelles
-- valeurs d'énumération doivent être validées avant d'être utilisées).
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
      count(*) filter (where type = 'inquiry') as inquiries,
      count(*) filter (where type = 'dealer_site_click') as site_clicks,
      count(*) filter (where type = 'source_click') as source_clicks,
      count(*) filter (where type = 'phone_click') as phone_clicks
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

-- Correctif : depuis que la fonction lit aussi organizations (qui a une
-- colonne « kind »), le paramètre kind était ambigu et chaque appel échouait.
-- Le nom du paramètre est conservé (appels existants) ; il est qualifié.
create or replace function public.record_listing_event(target uuid, kind public.listing_event_type)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.listing_events (listing_id, organization_id, type)
  select l.id, l.organization_id, record_listing_event.kind from public.listings l
  left join public.organizations o on o.id = l.organization_id
  where l.id = target and l.status = 'online'
    and (l.organization_id is null or o.verification = 'verified');
end;
$$;

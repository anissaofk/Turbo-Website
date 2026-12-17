-- ════════════════════════════════════════════════════════════════════
-- Autiva — Liens directs vers les concessionnaires.
--  • L'entreprise renseigne l'adresse de son inventaire (son site officiel
--    et son logo existent déjà) ; chaque annonce d'entreprise peut garder
--    l'adresse de sa fiche d'origine. Seuls http et https sont acceptés.
--  • Une annonce de particulier n'a jamais de lien externe.
--  • Nouveaux événements anonymes : clics vers le site du concessionnaire,
--    vers l'annonce d'origine et sur le numéro de téléphone. Aucun
--    identifiant de visiteur n'est enregistré.
-- ════════════════════════════════════════════════════════════════════

alter table public.organizations
  add column if not exists inventory_url text
    check (inventory_url is null or (char_length(inventory_url) <= 500 and inventory_url ~* '^https?://[^\s/@]+\.[^\s/@]+'));

alter table public.listings
  add column if not exists source_url text
    check (source_url is null or (char_length(source_url) <= 1000 and source_url ~* '^https?://[^\s/@]+\.[^\s/@]+'));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_source_url_business') then
    alter table public.listings
      add constraint listings_source_url_business check (source_url is null or organization_id is not null);
  end if;
end;
$$;

grant update (inventory_url) on public.organizations to authenticated;

alter type public.listing_event_type add value if not exists 'dealer_site_click';
alter type public.listing_event_type add value if not exists 'source_click';
alter type public.listing_event_type add value if not exists 'phone_click';

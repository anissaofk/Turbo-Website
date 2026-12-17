-- Cadrage facultatif des photos d'annonce, sans toucher au fichier :
-- point à garder visible quand la photo remplit le cadre des cartes
-- (0 = gauche ou haut, 1 = droite ou bas). Null = photo entière.
alter table public.listing_photos
  add column if not exists focus_x real check (focus_x is null or focus_x between 0 and 1),
  add column if not exists focus_y real check (focus_y is null or focus_y between 0 and 1);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listing_photos_focus_pair') then
    alter table public.listing_photos
      add constraint listing_photos_focus_pair check ((focus_x is null) = (focus_y is null));
  end if;
end;
$$;

-- Le titulaire peut régler le cadrage, et remplacer ou pivoter le fichier
-- d'une photo (nouveau chemin, toujours contrôlé par check_listing_photo :
-- dossier de son propriétaire et de son annonce).
grant update (focus_x, focus_y, path, width, height) on public.listing_photos to authenticated;

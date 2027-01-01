-- Sterne aus der Recherche und die Art einer Aktivität (Entwurf „Entdecken“).
-- Eigene Sterne bleiben je Person in place_user_data.rating.
alter table public.places
  add column research_rating smallint check (research_rating between 1 and 5),
  add column activity_kind text check (activity_kind in (
    'hiking', 'mountaineering', 'kayak', 'rafting', 'canyoning', 'riding',
    'whale_watching', 'cycling', 'fishing', 'sightseeing', 'nature', 'other'
  ));

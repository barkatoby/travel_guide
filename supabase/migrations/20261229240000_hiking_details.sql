-- Angaben zu Wanderungen (Lastenheft 3.7). Der Verlauf liegt an der Aktivität:
-- [Länge, Breite, Höhe oder null] je Punkt, für Höhenprofil und GPX-Export.
alter table public.activities
  add column start_point text check (char_length(start_point) <= 200),
  add column end_point text check (char_length(end_point) <= 200),
  add column season text check (char_length(season) <= 200),
  add column safety_notes text check (char_length(safety_notes) <= 2000),
  add column track jsonb check (
    case when jsonb_typeof(track) = 'array'
      then jsonb_array_length(track) <= 2001
      else track is null
    end
  ),
  add constraint activities_trip_id_id_key unique (trip_id, id);

-- Die Kartenlinie einer importierten Datei gehört zu ihrer Aktivität derselben
-- Reise, damit ein erneuter Import sie ersetzt.
alter table public.routes
  add column activity_id uuid,
  add foreign key (trip_id, activity_id)
    references public.activities (trip_id, id) on delete set null (activity_id);
create index on public.routes (trip_id, activity_id);

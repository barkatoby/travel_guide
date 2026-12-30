-- Plan B bei schlechtem Wetter (ADR 0016): ein Ort der Reise je Tag.

alter table public.trip_days
  add column rain_place_id uuid references public.places (id) on delete set null;
create index on public.trip_days (rain_place_id);

drop trigger b_check_places on public.trip_days;
create trigger b_check_places before insert or update on public.trip_days
  for each row execute function private.check_place_refs(
    'start_place_id', 'end_place_id', 'overnight_place_id', 'rain_place_id');

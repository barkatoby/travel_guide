-- Routenwahl (ADR 0015): Standard je Reise, Abweichung je Tag und die Angaben,
-- warum eine Route gewählt wurde.

alter table public.trips add column route_profile text not null default 'fast'
  check (route_profile in ('fast', 'eco', 'scenic'));
alter table public.trip_days add column route_profile text
  check (route_profile in ('fast', 'eco', 'scenic'));
alter table public.routes add column profile_info jsonb
  check (profile_info is null or jsonb_typeof(profile_info) = 'object');

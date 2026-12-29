-- Straßenrouten (ADR 0011): Fahrzeuge je Benutzer, Wahl je Reise als Kopie der
-- wirksamen Werte und die Angaben, aus denen eine Route berechnet wurde.

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  height_m numeric(4, 2) not null check (height_m between 0.5 and 6),
  width_m numeric(4, 2) not null check (width_m between 0.5 and 4),
  length_m numeric(5, 2) check (length_m between 1 and 30),
  roof_height_m numeric(4, 2) not null default 0 check (roof_height_m between 0 and 3),
  trailer_height_m numeric(4, 2) check (trailer_height_m between 0.3 and 6),
  trailer_width_m numeric(4, 2) check (trailer_width_m between 0.3 and 4),
  trailer_length_m numeric(5, 2) check (trailer_length_m between 0.5 and 30),
  trailer_max_speed_kmh integer check (trailer_max_speed_kmh between 20 and 130),
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);
create index on public.vehicles (owner_id, change_xid);

alter table public.vehicles enable row level security;
grant select, insert, update on public.vehicles to authenticated;

create policy own on public.vehicles for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create trigger a_immutable before update on public.vehicles
  for each row execute function private.forbid_change('id', 'owner_id');
create trigger z_touch before insert or update on public.vehicles
  for each row execute function private.touch();

alter table public.trips add column vehicle jsonb
  check (vehicle is null or jsonb_typeof(vehicle) = 'object');
alter table public.trip_days
  add column avoid_ferries boolean not null default false,
  add column use_unpaved boolean not null default false;
alter table public.routes
  add column has_ferry boolean not null default false,
  add column unpaved_m integer check (unpaved_m >= 0),
  add column input_key text check (char_length(input_key) <= 2000);

create or replace function private.synced_tables()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'profiles', 'trips', 'trip_members', 'trip_regions', 'places', 'trip_days', 'trip_places',
    'place_user_data', 'accommodations', 'sources', 'routes', 'route_stops', 'activities',
    'bookings', 'expenses', 'expense_shares', 'notes', 'journal_entries', 'media',
    'checklist_items', 'vehicles'
  ];
$$;

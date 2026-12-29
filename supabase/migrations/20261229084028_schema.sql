-- Tabellen, Beziehungen und Indizes (docs/DATA_MODEL.md).
-- Rechte und Trigger folgen in der nächsten Migration.

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

set search_path = public, extensions;

create type public.trip_role as enum ('owner', 'editor', 'viewer');
create type public.trip_status as enum ('planning', 'active', 'completed', 'archived');
create type public.visibility as enum ('shared', 'private');
create type public.verification_status as enum ('unverified', 'researched', 'verified');
create type public.planning_status as enum ('saved', 'planned', 'visited', 'discarded');
create type public.route_kind as enum ('planned', 'alternative', 'actual');
create type public.booking_status as enum ('planned', 'requested', 'confirmed', 'cancelled');
create type public.media_kind as enum ('photo', 'gpx', 'document');
create type public.upload_status as enum ('pending', 'uploaded', 'failed');
create type public.job_status as enum ('queued', 'running', 'succeeded', 'failed');
create type public.proposal_status as enum ('pending', 'confirmed', 'rejected', 'executed', 'failed');

-- Personen ---------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  locale text not null default 'de' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  default_currency text not null default 'EUR' check (default_currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);

-- Stammdaten -------------------------------------------------------------

create table public.regions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  parent_id uuid references public.regions (id) on delete set null,
  area geometry(MultiPolygon, 4326),
  created_at timestamptz not null default now()
);
create index on public.regions (parent_id);
create index on public.regions using gist (area);

create table public.place_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]*$'),
  label text not null,
  icon text,
  parent_id uuid references public.place_categories (id) on delete set null
);
create index on public.place_categories (parent_id);

create table public.offline_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version integer not null check (version > 0),
  coverage geometry(Polygon, 4326) not null,
  min_zoom smallint not null check (min_zoom between 0 and 22),
  max_zoom smallint not null check (max_zoom between 0 and 22),
  size_bytes bigint not null check (size_bytes >= 0),
  files jsonb not null default '[]',
  attribution text not null,
  created_at timestamptz not null default now(),
  unique (name, version),
  check (min_zoom <= max_zoom)
);
create index on public.offline_packages using gist (coverage);

-- Reisen -----------------------------------------------------------------

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  description text,
  start_date date,
  end_date date,
  travel_type text,
  cover_path text,
  budget numeric(14, 2) check (budget >= 0),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  status public.trip_status not null default 'planning',
  country_codes text[] not null default '{}'
    check (array_to_string(country_codes, ',') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index on public.trips (created_by);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.trip_role not null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz check (deleted_at is null),
  change_xid xid8 not null default pg_current_xact_id(),
  unique (trip_id, user_id)
);
create index on public.trip_members (user_id, trip_id);

create table public.trip_invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  role public.trip_role not null check (role <> 'owner'),
  token_hash bytea not null unique,
  email text check (email = lower(email)),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.trip_invitations (trip_id);
create index on public.trip_invitations (accepted_by);
create index on public.trip_invitations (created_by);

create table public.trip_regions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  region_id uuid not null references public.regions (id) on delete cascade,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);
create unique index on public.trip_regions (trip_id, region_id) where deleted_at is null;
create index on public.trip_regions (trip_id, change_xid);
create index on public.trip_regions (region_id);

-- Orte -------------------------------------------------------------------

create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 300),
  description text,
  category_id uuid references public.place_categories (id) on delete set null,
  location geometry(Point, 4326),
  address text,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  region_id uuid references public.regions (id) on delete set null,
  contact jsonb not null default '{}',
  price_info text,
  opening_hours text,
  season text,
  verification_status public.verification_status not null default 'unverified',
  verified_at date,
  confidence smallint check (confidence between 0 and 100),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);
create index on public.places using gist (location);
create index on public.places using gist ((location::geography));
create index on public.places (created_by);
create index on public.places (category_id);
create index on public.places (region_id);
create index on public.places (change_xid);

create table public.trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  date date not null,
  position integer not null default 0,
  title text,
  start_place_id uuid references public.places (id) on delete set null,
  end_place_id uuid references public.places (id) on delete set null,
  overnight_place_id uuid references public.places (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (trip_id, id)
);
create unique index on public.trip_days (trip_id, date) where deleted_at is null;
create index on public.trip_days (trip_id, change_xid);
create index on public.trip_days (start_place_id);
create index on public.trip_days (end_place_id);
create index on public.trip_days (overnight_place_id);

create table public.trip_places (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  planning_status public.planning_status not null default 'saved',
  trip_day_id uuid,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create unique index on public.trip_places (trip_id, place_id) where deleted_at is null;
create index on public.trip_places (trip_id, change_xid);
create index on public.trip_places (place_id);
create index on public.trip_places (trip_id, trip_day_id);

create table public.place_user_data (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  note text,
  is_favorite boolean not null default false,
  rating smallint check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (place_id, user_id)
);
create index on public.place_user_data (user_id, change_xid);

create table public.accommodations (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null unique references public.places (id) on delete cascade,
  kind text not null,
  amenities jsonb not null default '{}',
  access_notes text,
  max_height_m numeric(5, 2) check (max_height_m > 0),
  max_length_m numeric(5, 2) check (max_length_m > 0),
  max_weight_kg integer check (max_weight_kg > 0),
  reservation_info text,
  season text,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  url text not null check (url ~ '^https?://'),
  publisher text,
  retrieved_at timestamptz not null,
  supported_fields text[] not null default '{}',
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);
create index on public.sources (place_id);

-- Tagesplanung -----------------------------------------------------------

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid,
  kind public.route_kind not null default 'planned',
  path geometry(LineString, 4326),
  distance_m integer check (distance_m >= 0),
  duration_s integer check (duration_s >= 0),
  calculation_source text,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (trip_id, id),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create index on public.routes (trip_id, change_xid);
create index on public.routes (trip_id, trip_day_id);
create index on public.routes using gist (path);

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  route_id uuid not null,
  place_id uuid references public.places (id) on delete cascade,
  location geometry(Point, 4326),
  position integer not null,
  stay_duration_s integer check (stay_duration_s >= 0),
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  check (place_id is not null or location is not null),
  foreign key (trip_id, route_id) references public.routes (trip_id, id) on delete cascade
);
create index on public.route_stops (trip_id, route_id, position);
create index on public.route_stops (trip_id, change_xid);
create index on public.route_stops (place_id);
create index on public.route_stops using gist (location);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid,
  place_id uuid references public.places (id) on delete set null,
  kind text not null,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  distance_m integer check (distance_m >= 0),
  ascent_m integer check (ascent_m >= 0),
  descent_m integer check (descent_m >= 0),
  duration_s integer check (duration_s >= 0),
  difficulty text,
  difficulty_scale text,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create index on public.activities (trip_id, change_xid);
create index on public.activities (trip_id, trip_day_id);
create index on public.activities (place_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid,
  place_id uuid references public.places (id) on delete set null,
  kind text not null,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.booking_status not null default 'planned',
  price numeric(14, 2) check (price >= 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  reference text,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at),
  check (price is null or currency is not null),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create index on public.bookings (trip_id, change_xid);
create index on public.bookings (trip_id, trip_day_id);
create index on public.bookings (place_id);

-- Gemeinsame und private Einträge ----------------------------------------

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  category text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  exchange_rate numeric(18, 8) check (exchange_rate > 0),
  spent_on date not null,
  description text,
  paid_by uuid references public.profiles (id) on delete set null,
  visibility public.visibility not null default 'shared',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (trip_id, id)
);
create index on public.expenses (trip_id, change_xid);
create index on public.expenses (paid_by);
create index on public.expenses (created_by);

create table public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  expense_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(14, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  foreign key (trip_id, expense_id) references public.expenses (trip_id, id) on delete cascade
);
create unique index on public.expense_shares (expense_id, user_id) where deleted_at is null;
create index on public.expense_shares (trip_id, expense_id);
create index on public.expense_shares (trip_id, change_xid);
create index on public.expense_shares (user_id);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid,
  place_id uuid references public.places (id) on delete set null,
  body text not null,
  visibility public.visibility not null default 'private',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create index on public.notes (trip_id, change_xid);
create index on public.notes (trip_id, trip_day_id);
create index on public.notes (place_id);
create index on public.notes (created_by);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid,
  place_id uuid references public.places (id) on delete set null,
  body text not null default '',
  entry_at timestamptz not null default now(),
  location geometry(Point, 4326),
  visibility public.visibility not null default 'private',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (trip_id, id),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete set null (trip_day_id)
);
create index on public.journal_entries (trip_id, change_xid);
create index on public.journal_entries (trip_id, trip_day_id);
create index on public.journal_entries (place_id);
create index on public.journal_entries (created_by);
create index on public.journal_entries using gist (location);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  journal_entry_id uuid,
  kind public.media_kind not null,
  storage_path text not null unique,
  upload_status public.upload_status not null default 'pending',
  mime_type text,
  size_bytes bigint check (size_bytes >= 0),
  visibility public.visibility not null default 'private',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  foreign key (trip_id, journal_entry_id)
    references public.journal_entries (trip_id, id) on delete cascade
);
create index on public.media (trip_id, change_xid);
create index on public.media (trip_id, journal_entry_id);
create index on public.media (created_by);

-- Synchronisation, KI und Protokoll ---------------------------------------

create table public.sync_operations (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  base_version integer,
  result jsonb,
  created_at timestamptz not null default now()
);
create index on public.sync_operations (user_id, created_at);

create table public.ai_research_jobs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  prompt text not null,
  status public.job_status not null default 'queued',
  result jsonb,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  created_at timestamptz not null default now(),
  unique (trip_id, id)
);
create index on public.ai_research_jobs (user_id);

create table public.ai_action_proposals (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  job_id uuid,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tool text not null,
  payload jsonb not null,
  status public.proposal_status not null default 'pending',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (trip_id, job_id)
    references public.ai_research_jobs (trip_id, id) on delete cascade
);
create index on public.ai_action_proposals (trip_id, job_id);
create index on public.ai_action_proposals (user_id);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_log (trip_id, created_at);

-- Allgemeine Ortskategorien (Lastenheft 3.4), ohne Länderbezug.
insert into public.place_categories (key, label) values
  ('sight', 'Sehenswürdigkeit'),
  ('nature', 'Natur'),
  ('accommodation', 'Unterkunft'),
  ('camping', 'Camping und Stellplatz'),
  ('activity', 'Aktivität'),
  ('food', 'Essen und Trinken'),
  ('supply', 'Versorgung'),
  ('transport', 'Verkehr'),
  ('other', 'Sonstiges');

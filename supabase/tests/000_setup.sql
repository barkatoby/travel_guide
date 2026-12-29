-- Gemeinsame Testhilfen. Läuft als erste Datei und bleibt nur in der lokalen
-- Testdatenbank. Namen und Adressen sind erfunden.
create extension if not exists pgtap with schema extensions;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Legt ein bestätigtes Konto an.
create or replace function tests.create_user(p_id uuid, p_email text)
returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, now());
$$;

create or replace function tests.uid(p_name text)
returns uuid language sql immutable as $$
  select case p_name
    when 'owner' then '00000000-0000-0000-0000-000000000001'
    when 'editor' then '00000000-0000-0000-0000-000000000002'
    when 'viewer' then '00000000-0000-0000-0000-000000000003'
    when 'stranger' then '00000000-0000-0000-0000-000000000004'
  end::uuid;
$$;

-- Wechselt in die Rolle eines angemeldeten Benutzers.
create or replace function tests.login(p_name text)
returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', tests.uid(p_name), 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Zahl der betroffenen Zeilen. RLS lässt verbotene Änderungen ohne Fehler ins
-- Leere laufen, deshalb reicht throws_ok dafür nicht.
create or replace function tests.affected(p_sql text)
returns integer language plpgsql as $$
declare
  n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Reise mit Owner, Editor und Viewer, dazu je ein Datensatz je Tabelle.
create or replace function tests.seed()
returns void language plpgsql as $$
begin
  perform tests.create_user(tests.uid(n), n || '@example.test')
  from unnest(array['owner', 'editor', 'viewer', 'stranger']) n;

  perform tests.login('owner');
  perform public.create_trip('Testreise', 'a0000000-0000-0000-0000-000000000001');
  reset role;
  insert into public.trip_members (trip_id, user_id, role) values
    ('a0000000-0000-0000-0000-000000000001', tests.uid('editor'), 'editor'),
    ('a0000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'viewer');

  perform tests.login('owner');
  insert into public.places (id, name, location)
    values ('b0000000-0000-0000-0000-000000000001', 'Ort A', extensions.st_setsrid(extensions.st_makepoint(10, 50), 4326));
  insert into public.trip_places (trip_id, place_id)
    values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
  insert into public.accommodations (place_id, kind) values ('b0000000-0000-0000-0000-000000000001', 'camping');
  insert into public.sources (place_id, url, retrieved_at)
    values ('b0000000-0000-0000-0000-000000000001', 'https://example.test', now());
  reset role;
  insert into public.regions (id, name) values ('c0000000-0000-0000-0000-000000000001', 'Testregion');
  perform tests.login('owner');
  insert into public.trip_regions (trip_id, region_id)
    values ('a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001');
  insert into public.trip_days (id, trip_id, date)
    values ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2030-01-01');
  insert into public.routes (id, trip_id, trip_day_id)
    values ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001');
  insert into public.route_stops (trip_id, route_id, place_id, position)
    values ('a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 1);
  insert into public.activities (trip_id, kind, title) values ('a0000000-0000-0000-0000-000000000001', 'hike', 'Tour');
  insert into public.bookings (trip_id, kind, title) values ('a0000000-0000-0000-0000-000000000001', 'ferry', 'Überfahrt');
  insert into public.expenses (id, trip_id, category, amount, currency, spent_on, visibility)
    values ('f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'fuel', 10, 'EUR', '2030-01-01', 'shared');
  insert into public.expense_shares (trip_id, expense_id, user_id, amount)
    values ('a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', tests.uid('viewer'), 5);
  insert into public.notes (trip_id, body, visibility) values ('a0000000-0000-0000-0000-000000000001', 'Notiz', 'shared');
  insert into public.journal_entries (id, trip_id, visibility)
    values ('90000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'shared');
  insert into public.media (trip_id, journal_entry_id, kind, storage_path, visibility)
    values ('a0000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', 'photo', 'a0000000-0000-0000-0000-000000000001/1', 'shared');
  reset role;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

begin;
select plan(1);
select pass('Testhilfen geladen');
select * from finish();
rollback;

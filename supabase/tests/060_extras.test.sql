begin;
select plan(11);

select tests.create_user(tests.uid(n), n || '@example.com')
from unnest(array['owner', 'editor', 'viewer', 'stranger']) n;

select tests.login('owner');
select public.create_trip(
  p_name := 'Vorlage', p_id := '10000000-0000-0000-0000-000000000001',
  p_start_date := '2031-03-01', p_end_date := '2031-03-02');
reset role;
insert into public.trip_members (trip_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'viewer');
select tests.login('owner');
insert into public.places (id, name, created_by) values
  ('20000000-0000-0000-0000-000000000001', 'Ziel', tests.uid('owner'));
insert into public.trip_places (trip_id, place_id, planning_status) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'visited');
insert into public.trip_days (id, trip_id, date, title, end_place_id) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   '2031-03-02', 'Ankunft', '20000000-0000-0000-0000-000000000001');
update public.trip_places set trip_day_id = '30000000-0000-0000-0000-000000000001';

select lives_ok(
  $$ insert into public.trip_regions (trip_id, name)
     values ('10000000-0000-0000-0000-000000000001', 'Hochland') $$,
  'Region mit freiem Namen');
select throws_ok(
  $$ insert into public.trip_regions (trip_id) values ('10000000-0000-0000-0000-000000000001') $$,
  '23514', null, 'Region ohne Namen und ohne Stammdaten wird abgelehnt');

select public.duplicate_trip('10000000-0000-0000-0000-000000000001', 'Kopie', '2031-04-10');
select results_eq(
  $$ select start_date, end_date from public.trips where name = 'Kopie' $$,
  $$ values ('2031-04-10'::date, '2031-04-11'::date) $$, 'Zeitraum verschoben');
select results_eq(
  $$ select d.date, d.title, tp.planning_status::text, d.end_place_id = tp.place_id,
            tp.trip_day_id = d.id
     from public.trips t
     join public.trip_days d on d.trip_id = t.id
     join public.trip_places tp on tp.trip_id = t.id
     where t.name = 'Kopie' $$,
  $$ values ('2031-04-11'::date, 'Ankunft', 'planned', true, true) $$,
  'Tag, Ort und Zuordnung kopiert');
select results_eq(
  $$ select r.name from public.trip_regions r join public.trips t on t.id = r.trip_id
     where t.name = 'Kopie' $$, $$ values ('Hochland') $$, 'Region kopiert');

select tests.login('viewer');
select throws_ok(
  $$ select public.duplicate_trip('10000000-0000-0000-0000-000000000001', 'x') $$,
  '42501', 'not_allowed', 'Viewer darf nicht duplizieren');
select tests.login('stranger');
select throws_ok(
  $$ select public.duplicate_trip('10000000-0000-0000-0000-000000000001', 'x') $$,
  '42501', 'not_allowed', 'Fremde dürfen nicht duplizieren');

-- Speicher: Die Datei folgt der Zeile in public.media.
select tests.login('owner');
insert into public.media (trip_id, kind, storage_path) values
  ('10000000-0000-0000-0000-000000000001', 'photo',
   '10000000-0000-0000-0000-000000000001/privat.jpg');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('media', '10000000-0000-0000-0000-000000000001/privat.jpg') $$,
  'Eigene Datei hochladen');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('media', '10000000-0000-0000-0000-000000000001/ohne-zeile.jpg') $$,
  '42501', null, 'Ohne Zeile kein Upload');
select throws_ok(
  $$ insert into public.media (trip_id, kind, storage_path)
     values ('10000000-0000-0000-0000-000000000001', 'photo', 'fremd/bild.jpg') $$,
  '23514', null, 'Pfad außerhalb der Reise');
select tests.login('viewer');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'media' $$,
  'Private Datei bleibt für andere Mitglieder unsichtbar');

select * from finish();
rollback;

-- Recherchierte Einschätzungen: Rechte, Länge, Abgleich und Kopie.
begin;
select plan(5);

select tests.create_user(tests.uid(n), n || '@example.com')
from unnest(array['owner', 'viewer']) n;

select tests.login('owner');
select public.create_trip(
  p_name := 'Recherche', p_id := '10000000-0000-0000-0000-000000000001');
reset role;
insert into public.trip_members (trip_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'viewer');
select tests.login('owner');
insert into public.places (id, name) values ('30000000-0000-0000-0000-000000000001', 'Ort A');
insert into public.trip_places (trip_id, place_id) values
  ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001');

select is(
  tests.affected($$ update public.places
    set research_summary = 'Text', researched_at = '2031-01-01' $$), 1,
  'Owner speichert eine Einschätzung');
select throws_ok(
  $$ update public.places set research_summary = repeat('x', 1501) $$,
  '23514', null, 'Höchstens 1500 Zeichen');
select ok(
  (select public.pull_changes() -> 'changes' -> 'places' -> 0 ->> 'research_summary') = 'Text',
  'Abgleich liefert die Einschätzung');

select public.duplicate_trip('10000000-0000-0000-0000-000000000001', 'Kopie');
select is(
  (select count(*)::int from public.places
   where research_summary = 'Text' and researched_at = '2031-01-01'), 2,
  'Kopierte Reise behält die Einschätzung');

select tests.login('viewer');
select is(
  tests.affected($$ update public.places set research_summary = 'anders' $$), 0,
  'Viewer ändert nichts');

select * from finish();
rollback;

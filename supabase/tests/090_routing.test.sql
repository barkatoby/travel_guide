-- Fahrzeuge gehören ihrem Besitzer; Angaben zur Route ändern nur Owner und Editor.
begin;
select plan(12);

select tests.create_user(tests.uid(n), n || '@example.com')
from unnest(array['owner', 'editor', 'viewer', 'stranger']) n;

select tests.login('owner');
select public.create_trip(
  p_name := 'Routen', p_id := '10000000-0000-0000-0000-000000000001');
reset role;
insert into public.trip_members (trip_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', tests.uid('editor'), 'editor'),
  ('10000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'viewer');
insert into public.trip_days (id, trip_id, date) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '2031-01-01');

select tests.login('owner');
select lives_ok(
  $$ insert into public.vehicles (name, height_m, width_m) values ('Bus', 2.6, 2.1) $$,
  'Eigenes Fahrzeug anlegen');
select results_eq(
  $$ select owner_id from public.vehicles $$, $$ select tests.uid('owner') $$,
  'Besitzer ist das eigene Konto');
select ok((select public.pull_changes() -> 'changes' ? 'vehicles'), 'Abgleich liefert Fahrzeuge');

select lives_ok(
  $$ update public.vehicles set model = 'defender-110-d300', tyre_size = '255/65 R19',
       tyre_front_bar = 2.3, tyre_rear_bar = 2.5 $$,
  'Modell und Reifenangaben speichern');
select throws_ok(
  $$ update public.vehicles set tyre_front_bar = 9 $$,
  '23514', null, 'Unmöglicher Reifendruck wird abgelehnt');
select lives_ok(
  $$ update public.vehicles set consumption_l_100km = 10.2, tank_l = 89 $$,
  'Verbrauch und Tankgröße speichern');
select throws_ok(
  $$ update public.vehicles set consumption_l_100km = 0 $$,
  '23514', null, 'Verbrauch null wird abgelehnt');

select tests.login('editor');
select is_empty($$ select 1 from public.vehicles $$, 'Fremde Fahrzeuge bleiben unsichtbar');
select throws_ok(
  $$ insert into public.vehicles (owner_id, name, height_m, width_m)
     values (tests.uid('owner'), 'x', 2, 2) $$,
  '42501', null, 'Kein Fahrzeug im Namen anderer');
select is(
  tests.affected($$ update public.trip_days set avoid_ferries = true $$), 1,
  'Editor wählt „Fähre vermeiden“');

select tests.login('viewer');
select is(
  tests.affected($$ update public.trip_days set use_unpaved = true $$), 0,
  'Viewer ändert nichts an der Route');
select is(
  tests.affected($$ update public.trips set vehicle = '{}' $$), 0,
  'Viewer wählt kein Fahrzeug');

select * from finish();
rollback;

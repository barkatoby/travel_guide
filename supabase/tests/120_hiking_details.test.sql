-- Angaben zu Wanderungen: Grenzen und Zuordnung der Kartenlinie.
begin;
select plan(5);
select tests.seed();

select tests.login('editor');
select lives_ok(
  $$ insert into public.activities (id, trip_id, kind, title, season, safety_notes, track)
     values ('92000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
       'hiking', 'Weg', 'Juni bis September', 'Trittsicherheit nötig', '[[8,47,400],[8.1,47,null]]') $$,
  'Editor speichert Angaben und Verlauf');
select throws_ok(
  $$ update public.activities set track = '{"a":1}' where id = '92000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Der Verlauf ist eine Liste');
select lives_ok(
  $$ insert into public.routes (trip_id, activity_id, kind)
     values ('a0000000-0000-0000-0000-000000000001', '92000000-0000-0000-0000-000000000001', 'planned') $$,
  'Linie zur Aktivität derselben Reise');
select public.create_trip('Andere', 'a0000000-0000-0000-0000-000000000007');
select throws_ok(
  $$ insert into public.routes (trip_id, activity_id, kind)
     values ('a0000000-0000-0000-0000-000000000007', '92000000-0000-0000-0000-000000000001', 'planned') $$,
  '23503', null, 'Keine Linie zu einer Aktivität einer anderen Reise');
reset role;

select tests.login('viewer');
select is(
  tests.affected($$ update public.activities set safety_notes = 'x'
    where id = '92000000-0000-0000-0000-000000000001' $$),
  0, 'Viewer ändert nichts');
reset role;

select * from finish();
rollback;

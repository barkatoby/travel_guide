-- Plan B (ADR 0016) muss ein Ort der eigenen Reise sein.
begin;
select plan(3);
select tests.seed();

select tests.login('editor');
select public.create_trip('Eigene', 'a0000000-0000-0000-0000-000000000002');
insert into public.trip_days (trip_id, date)
  values ('a0000000-0000-0000-0000-000000000002', '2031-05-01');
select throws_ok(
  $$ update public.trip_days set rain_place_id = 'b0000000-0000-0000-0000-000000000001'
     where trip_id = 'a0000000-0000-0000-0000-000000000002' $$,
  '42501', 'place_not_in_trip', 'Ort einer anderen Reise wird abgelehnt');
insert into public.places (id, name) values ('b0000000-0000-0000-0000-000000000013', 'Museum');
insert into public.trip_places (trip_id, place_id)
  values ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000013');
select lives_ok(
  $$ update public.trip_days set rain_place_id = 'b0000000-0000-0000-0000-000000000013'
     where trip_id = 'a0000000-0000-0000-0000-000000000002' $$,
  'Ort der Reise geht');
reset role;

select tests.login('viewer');
select is(
  tests.affected($$ update public.trip_days set rain_place_id = null $$),
  0, 'Betrachter ändern nichts');
reset role;

select * from finish();
rollback;

-- Region und Fotos an Orten: Rechte, Zuordnung und Kopie.
begin;
select plan(8);
select tests.seed();

select tests.login('editor');
select lives_ok(
  $$ insert into public.media (id, trip_id, place_id, kind, storage_path, visibility)
     values ('91000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
       'b0000000-0000-0000-0000-000000000001', 'photo',
       'a0000000-0000-0000-0000-000000000001/ort', 'shared') $$,
  'Editor hängt ein Foto an einen Ort der Reise');
update public.places set region = 'Testregion' where id = 'b0000000-0000-0000-0000-000000000001';
select public.create_trip('Andere', 'a0000000-0000-0000-0000-000000000007');
select throws_ok(
  $$ insert into public.media (trip_id, place_id, kind, storage_path, visibility)
     values ('a0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000001',
       'photo', 'a0000000-0000-0000-0000-000000000007/x', 'shared') $$,
  '42501', 'place_not_in_trip', 'Kein Foto zu einem Ort einer anderen Reise');
select throws_ok(
  $$ update public.media set place_id = null where id = '91000000-0000-0000-0000-000000000001' $$,
  '42501', 'column_immutable: place_id', 'Die Zuordnung bleibt');
select public.duplicate_trip('a0000000-0000-0000-0000-000000000001', 'Kopie');
select is(
  (select count(*)::int from public.places where region = 'Testregion'), 2,
  'Kopierte Reise behält die Region');
reset role;

select tests.login('viewer');
select isnt_empty(
  $$ select 1 from public.media where id = '91000000-0000-0000-0000-000000000001' $$,
  'Viewer sieht das Foto');
select throws_ok(
  $$ insert into public.media (trip_id, place_id, kind, storage_path, visibility)
     values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
       'photo', 'a0000000-0000-0000-0000-000000000001/v', 'shared') $$,
  '42501', null, 'Viewer fügt keines hinzu');
select is(
  tests.affected($$ update public.media set deleted_at = now()
    where id = '91000000-0000-0000-0000-000000000001' $$),
  0, 'und entfernt keines');
reset role;

select tests.login('stranger');
select is_empty(
  $$ select 1 from public.media where place_id is not null $$,
  'Fremde sehen nichts');
reset role;

select * from finish();
rollback;

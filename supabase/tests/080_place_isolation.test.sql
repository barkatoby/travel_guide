-- Ein Ort gehört zu höchstens einer Reise. Wer sie verlässt, behält nichts.
begin;
select plan(12);
select tests.seed();

-- Editor legt selbst einen Ort an und holt sich eine Kopie in eine eigene Reise
select tests.login('editor');
insert into public.places (id, name) values ('b0000000-0000-0000-0000-000000000009', 'Vom Editor');
insert into public.trip_places (trip_id, place_id)
  values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000009');
select public.create_trip('Eigene', 'a0000000-0000-0000-0000-000000000002');
select throws_ok(
  $$ insert into public.trip_places (trip_id, place_id)
     values ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001') $$,
  '42501', 'place_in_other_trip', 'Ort einer Reise wird nicht mit einer zweiten verknüpft');
select lives_ok(
  $$ select public.duplicate_trip('a0000000-0000-0000-0000-000000000001', 'Kopie') $$,
  'Duplizieren geht weiter');
select is(
  (select count(*) from public.trip_places tp join public.trips t on t.id = tp.trip_id
   where t.name = 'Kopie' and tp.place_id in
     ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000009')),
  0::bigint, 'Die Kopie hat eigene Orte');
select is(
  (select count(*) from public.accommodations a
     join public.trip_places tp on tp.place_id = a.place_id
     join public.trips t on t.id = tp.trip_id where t.name = 'Kopie'),
  1::bigint, 'samt Übernachtungsangaben');
select is(
  (select count(*) from public.sources s
     join public.trip_places tp on tp.place_id = s.place_id
     join public.trips t on t.id = tp.trip_id where t.name = 'Kopie'),
  1::bigint, 'und Quellen');
reset role;

-- Owner entfernt den Editor
select tests.login('owner');
delete from public.trip_members where user_id = tests.uid('editor');
reset role;

select tests.login('editor');
select is_empty(
  $$ select 1 from public.places where id in
       ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000009') $$,
  'Entfernte sehen keinen Ort der Reise, auch keinen selbst angelegten');
select is(
  tests.affected($$ update public.places set name = 'x' where id = 'b0000000-0000-0000-0000-000000000009' $$),
  0, 'und ändern ihn nicht');
select throws_ok(
  $$ insert into public.trip_places (trip_id, place_id)
     values ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000009') $$,
  '42501', null, 'und holen ihn nicht zurück');
reset role;

-- Ort aus der Reise genommen: bleibt ihr zugehörig
select tests.login('owner');
update public.trip_places set deleted_at = now() where place_id = 'b0000000-0000-0000-0000-000000000009';
reset role;
select tests.login('editor');
select is_empty(
  $$ select 1 from public.places where id = 'b0000000-0000-0000-0000-000000000009' $$,
  'auch nachdem der Ort aus der Reise genommen wurde');
reset role;

-- Reise gelöscht: Mitglieder behalten ihre Orte, Entfernte bekommen nichts
select tests.login('owner');
delete from public.trips where id = 'a0000000-0000-0000-0000-000000000001';
select isnt_empty(
  $$ select 1 from public.places where id = 'b0000000-0000-0000-0000-000000000001' $$,
  'Owner behält eigene Orte einer gelöschten Reise');
select public.create_trip('Neu', 'a0000000-0000-0000-0000-000000000005');
select lives_ok(
  $$ insert into public.trip_places (trip_id, place_id)
     values ('a0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000001') $$,
  'und kann sie neu zuordnen');
reset role;
select tests.login('editor');
select is_empty(
  $$ select 1 from public.places where id = 'b0000000-0000-0000-0000-000000000009' $$,
  'Entfernte bekommen beim Löschen der Reise nichts zurück');

select * from finish();
rollback;

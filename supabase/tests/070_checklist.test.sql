-- Packliste und offene Punkte: Rechte, Abgleich und Duplizieren.
begin;
select plan(7);

select tests.create_user(tests.uid(n), n || '@example.com')
from unnest(array['owner', 'editor', 'viewer', 'stranger']) n;

select tests.login('owner');
select public.create_trip(
  p_name := 'Listen', p_id := '10000000-0000-0000-0000-000000000001');
reset role;
insert into public.trip_members (trip_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', tests.uid('editor'), 'editor'),
  ('10000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'viewer');

select tests.login('editor');
select lives_ok(
  $$ insert into public.checklist_items (trip_id, kind, title, done) values
     ('10000000-0000-0000-0000-000000000001', 'packing', 'Zelt', true),
     ('10000000-0000-0000-0000-000000000001', 'todo', 'Anbieter suchen', false) $$,
  'Editor legt Einträge an');
select ok(
  (select public.pull_changes() -> 'changes' ? 'checklist_items'),
  'Abgleich liefert die Einträge');

select tests.login('viewer');
select results_eq(
  $$ select count(*)::int from public.checklist_items $$, $$ values (2) $$,
  'Viewer liest');
select throws_ok(
  $$ insert into public.checklist_items (trip_id, kind, title)
     values ('10000000-0000-0000-0000-000000000001', 'todo', 'x') $$,
  '42501', null, 'Viewer legt nichts an');

select tests.login('stranger');
select is_empty($$ select 1 from public.checklist_items $$, 'Fremde sehen nichts');

select tests.login('owner');
select public.duplicate_trip('10000000-0000-0000-0000-000000000001', 'Kopie');
select results_eq(
  $$ select c.title, c.done from public.checklist_items c
     join public.trips t on t.id = c.trip_id where t.name = 'Kopie' $$,
  $$ values ('Zelt', false) $$, 'Nur die Packliste wird kopiert, ungepackt');
select throws_ok(
  $$ delete from public.checklist_items $$, '42501', null,
  'Gelöscht wird nur über deleted_at');

select * from finish();
rollback;

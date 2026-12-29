-- Die Rechtematrix aus docs/DATA_MODEL.md für Owner, Editor, Viewer und Fremde.
begin;
create temp table shared_tables (name text) on commit drop;
insert into shared_tables values
  ('trips'), ('trip_regions'), ('places'), ('trip_days'), ('trip_places'), ('accommodations'),
  ('sources'), ('routes'), ('route_stops'), ('activities'), ('bookings'), ('expenses'),
  ('expense_shares'), ('notes'), ('journal_entries'), ('media');
grant select on shared_tables to anon, authenticated;

select plan(16 * 9 + 12);
select tests.seed();

-- Ein "Ändern" ohne Inhaltsänderung genügt, um die Policy zu prüfen.
select tests.login('owner');
select isnt_empty(format('select 1 from public.%I', name), 'Owner liest ' || name) from shared_tables;
select ok(tests.affected(format('update public.%I set id = id', name)) > 0, 'Owner ändert ' || name) from shared_tables;
reset role;

select tests.login('editor');
select isnt_empty(format('select 1 from public.%I', name), 'Editor liest ' || name) from shared_tables;
select ok(tests.affected(format('update public.%I set id = id', name)) > 0, 'Editor ändert ' || name) from shared_tables;
reset role;

select tests.login('viewer');
select isnt_empty(format('select 1 from public.%I', name), 'Viewer liest ' || name) from shared_tables;
select is(tests.affected(format('update public.%I set id = id', name)), 0, 'Viewer ändert nicht ' || name) from shared_tables;
reset role;

select tests.login('stranger');
select is_empty(format('select 1 from public.%I', name), 'Fremde lesen nicht ' || name) from shared_tables;
select is(tests.affected(format('update public.%I set id = id', name)), 0, 'Fremde ändern nicht ' || name) from shared_tables;
reset role;

set local role anon;
select throws_ok(format('select 1 from public.%I', name), '42501', null, 'ohne Anmeldung kein Zugriff auf ' || name) from shared_tables;
reset role;

-- Anlegen mit bekannten fremden IDs
select tests.login('viewer');
select throws_ok($$ insert into public.trip_days (trip_id, date) values ('a0000000-0000-0000-0000-000000000001', '2030-02-01') $$,
  '42501', null, 'Viewer legt keinen Reisetag an');
select throws_ok($$ insert into public.notes (trip_id, body, visibility) values ('a0000000-0000-0000-0000-000000000001', 'x', 'shared') $$,
  '42501', null, 'Viewer legt keine gemeinsame Notiz an');
select lives_ok($$ insert into public.notes (trip_id, body) values ('a0000000-0000-0000-0000-000000000001', 'meine') $$,
  'Viewer legt eine private Notiz an');
reset role;

select tests.login('stranger');
select throws_ok($$ insert into public.trip_days (trip_id, date) values ('a0000000-0000-0000-0000-000000000001', '2030-02-01') $$,
  '42501', null, 'Fremde legen keinen Reisetag an');
select throws_ok($$ insert into public.notes (trip_id, body) values ('a0000000-0000-0000-0000-000000000001', 'x') $$,
  '42501', null, 'Fremde legen auch nichts Privates an');
select throws_ok($$ insert into public.trip_members (trip_id, user_id, role) values ('a0000000-0000-0000-0000-000000000001', tests.uid('stranger'), 'owner') $$,
  '42501', null, 'Niemand trägt sich selbst ein');
select throws_ok($$ insert into public.accommodations (place_id, kind) values ('b0000000-0000-0000-0000-000000000001', 'x') $$,
  '42501', null, 'Fremde ergänzen keinen fremden Ort');
select throws_ok($$ insert into public.place_user_data (place_id, user_id) values ('b0000000-0000-0000-0000-000000000001', tests.uid('stranger')) $$,
  '42501', null, 'Fremde hängen nichts an fremde Orte');

-- Fremden Ort in die eigene Reise holen
select lives_ok($$ select public.create_trip('Eigene', 'a0000000-0000-0000-0000-000000000002') $$, 'Fremde legen eigene Reisen an');
select throws_ok($$ insert into public.trip_places (trip_id, place_id) values ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'fremder Ort kommt nicht in die eigene Reise');
select throws_ok($$ insert into public.trip_days (trip_id, date, overnight_place_id) values ('a0000000-0000-0000-0000-000000000002', '2030-01-01', 'b0000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'auch nicht als Übernachtungsort');
select throws_ok($$ insert into public.routes (trip_id, trip_day_id) values ('a0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001') $$,
  '23503', null, 'kein Verweis auf den Reisetag einer anderen Reise');
reset role;

select * from finish();
rollback;

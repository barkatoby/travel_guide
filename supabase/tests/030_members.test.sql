-- Mitglieder, Einladungen und private Daten.
begin;
select plan(34);
select tests.seed();

-- Rollen verwalten
select tests.login('editor');
select is(tests.affected($$ update public.trip_members set role = 'owner' where user_id = tests.uid('editor') $$), 0, 'Editor vergibt keine Owner-Rechte');
select is(tests.affected($$ delete from public.trip_members where user_id = tests.uid('viewer') $$), 0, 'Editor entfernt niemanden');
select throws_ok($$ select * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'viewer') $$, '42501', null, 'Editor lädt nicht ein');
select is(tests.affected($$ delete from public.trips $$), 0, 'Editor löscht die Reise nicht');
select throws_ok($$ update public.trips set deleted_at = now() $$, '42501', null, 'Editor markiert die Reise nicht als gelöscht');
reset role;

select tests.login('owner');
select throws_ok($$ update public.trip_members set role = 'editor' where user_id = tests.uid('owner') $$, '23514', null, 'letzter Owner kann sich nicht herabstufen');
select throws_ok($$ delete from public.trip_members where user_id = tests.uid('owner') $$, '23514', null, 'letzter Owner kann nicht gehen');
select throws_ok($$ select * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'owner') $$, '23514', null, 'keine Einladung als Owner');

-- Einladungen
create temp table inv on commit drop as
  select 'link' as kind, * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'editor')
  union all select 'mail', * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'viewer', 'Someone@Example.test')
  union all select 'revoked', * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'viewer')
  union all select 'expired', * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'viewer');
select throws_ok($$ select token_hash from public.trip_invitations $$, '42501', null, 'auch der Owner liest den Hash nicht');
select is(tests.affected($$ update public.trip_invitations set revoked_at = now() where id = (select invitation_id from inv where kind = 'revoked') $$), 1, 'Owner widerruft');
reset role;
update public.trip_invitations set expires_at = now() - interval '1 minute' where id = (select invitation_id from inv where kind = 'expired');
grant select on inv to authenticated;

select tests.login('stranger');
select throws_ok(format('select public.accept_invitation(%L)', token), '22023', 'invitation_invalid', 'abgelehnt: ' || kind)
  from inv where kind in ('mail', 'revoked', 'expired') order by kind;
select throws_ok($$ select public.accept_invitation('falsch') $$, '22023', 'invitation_invalid', 'abgelehnt: unbekanntes Token');
select is_empty($$ select 1 from public.trips $$, 'vor dem Beitritt unsichtbar');
select is(public.accept_invitation(token), 'a0000000-0000-0000-0000-000000000001'::uuid, 'Einladungslink wird angenommen') from inv where kind = 'link';
select is((select role::text from public.trip_members where user_id = tests.uid('stranger')), 'editor', 'mit der eingeladenen Rolle');
select throws_ok(format('select public.accept_invitation(%L)', token), '22023', 'invitation_invalid', 'ein Link gilt nur einmal') from inv where kind = 'link';

-- Mitglied geht wieder
select is(tests.affected($$ delete from public.trip_members where user_id = tests.uid('stranger') $$), 1, 'Mitglied kann selbst gehen');
select is_empty($$ select 1 from public.trips $$, 'danach wieder unsichtbar');
reset role;

-- Private Daten
select tests.login('viewer');
insert into public.notes (trip_id, body) values ('a0000000-0000-0000-0000-000000000001', 'geheim');
insert into public.journal_entries (id, trip_id) values ('90000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');
insert into public.media (trip_id, journal_entry_id, kind, storage_path, visibility)
  values ('a0000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002', 'photo', 'a0000000-0000-0000-0000-000000000001/2', 'private');
insert into public.expenses (id, trip_id, category, amount, currency, spent_on, visibility)
  values ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'x', 1, 'EUR', '2030-01-01', 'private');
insert into public.expense_shares (trip_id, expense_id, user_id, amount)
  values ('a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', tests.uid('viewer'), 1);
insert into public.place_user_data (place_id, user_id, note) values ('b0000000-0000-0000-0000-000000000001', tests.uid('viewer'), 'mein');
reset role;

-- Gemeinsam markierte Medien an einem privaten Eintrag bleiben mit ihm verborgen.
select tests.login('editor');
insert into public.journal_entries (id, trip_id) values ('90000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001');
insert into public.media (trip_id, journal_entry_id, kind, storage_path, visibility)
  values ('a0000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'photo', 'a0000000-0000-0000-0000-000000000001/3', 'shared');
reset role;

select tests.login('owner');
select is((select count(*) from public.media where storage_path = 'a0000000-0000-0000-0000-000000000001/3'), 0::bigint, 'Medien sind nie sichtbarer als ihr Eintrag');
select is((select count(*) from public.notes where body = 'geheim'), 0::bigint, 'Owner sieht keine fremde private Notiz');
select is((select count(*) from public.journal_entries where id = '90000000-0000-0000-0000-000000000002'), 0::bigint, 'noch den privaten Journaleintrag');
select is((select count(*) from public.media where storage_path = 'a0000000-0000-0000-0000-000000000001/2'), 0::bigint, 'noch dessen Medien');
select is((select count(*) from public.expenses where visibility = 'private'), 0::bigint, 'noch private Ausgaben');
select is((select count(*) from public.expense_shares where expense_id = 'f0000000-0000-0000-0000-000000000002'), 0::bigint, 'noch deren Anteile');
select is((select count(*) from public.place_user_data), 0::bigint, 'noch private Angaben zu Orten');
select throws_ok($$ update public.notes set visibility = 'private' where body = 'Notiz' $$, '42501', 'visibility_locked', 'Geteiltes wird nicht wieder privat');
select throws_ok($$ update public.trip_places set trip_id = gen_random_uuid() $$, '42501', null, 'Datensätze wandern nicht in andere Reisen');
reset role;

-- Viewer einer Reise bekommt den Ort nicht über eine eigene Reise in die Hand
select tests.login('viewer');
select public.create_trip('Eigene', 'a0000000-0000-0000-0000-000000000003');
select throws_ok($$ insert into public.trip_places (trip_id, place_id) values ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'Viewer verschafft sich keine Rechte über eine eigene Reise');
reset role;

-- Protokoll
select tests.login('owner');
select isnt_empty($$ select 1 from public.audit_log where table_name = 'trip_invitations' $$, 'Owner liest das Protokoll');
reset role;
select tests.login('editor');
select is_empty($$ select 1 from public.audit_log $$, 'Editor nicht');
reset role;

-- Konto löschen: Privates verschwindet, Gemeinsames bleibt
select lives_ok($$ delete from auth.users where id = tests.uid('viewer') $$, 'Konto lässt sich löschen');
select lives_ok($$ delete from public.trips where id = 'a0000000-0000-0000-0000-000000000001' $$, 'Reise lässt sich vollständig löschen');

select * from finish();
rollback;

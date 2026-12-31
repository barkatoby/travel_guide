-- Verbundene Apps (ADR 0021): lesen nur die Reiseplanung, ändern nichts, legen
-- nur Vorschläge an.
begin;
select plan(20);
select tests.seed();

-- Wie tests.login, mit dem Anspruch client_id eines OAuth-Tokens.
create function tests.login_app(p_name text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', tests.uid(p_name),
    'role', 'authenticated', 'client_id', 'f0000000-0000-0000-0000-000000000001')::text, true);
  select set_config('role', 'authenticated', true);
$$;

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'spatial_ref_sys'
     and not exists (select 1 from pg_trigger where tgrelid = c.oid and tgname = 'a_block_oauth')),
  '{}'::text[], 'jede Tabelle sperrt das Schreiben verbundener Apps');
select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'spatial_ref_sys'
     and not exists (select 1 from pg_policies p where p.schemaname = 'public'
       and p.tablename = c.relname and p.policyname in ('no_oauth_read', 'oauth_own_membership'))),
  '{ai_action_proposals,place_categories,places,route_stops,routes,sources,trip_days,trip_places,trips}'::text[],
  'lesbar ist nur, was für die Planung freigegeben ist');

select tests.login_app('owner');
select is((select count(*) from public.trips), 1::bigint, 'Reisen sind lesbar');
select is((select count(*) from public.places), 1::bigint, 'Orte sind lesbar');
select is((select count(*) from public.trip_members), 1::bigint, 'nur die eigene Mitgliedschaft');
select is((select count(*) from public.bookings), 0::bigint, 'keine Buchungen');
select is((select count(*) from public.notes), 0::bigint, 'keine Notizen');
select is((select count(*) from public.expenses), 0::bigint, 'keine Ausgaben');
select is((select count(*) from public.profiles), 0::bigint, 'keine Profile');
select lives_ok($$ select public.pull_changes() $$, 'der Abruf geht');
select throws_ok(
  $$ update public.trips set name = 'Neu' $$,
  '42501', 'not_allowed_for_connected_app', 'Reisen ändern geht nicht');
select throws_ok(
  $$ insert into public.places (name) values ('X') $$,
  '42501', 'not_allowed_for_connected_app', 'Orte anlegen geht nicht');
select throws_ok(
  $$ select public.create_trip('X') $$,
  '42501', 'not_allowed_for_connected_app', 'auch nicht über Funktionen mit Sonderrechten');
select throws_ok(
  $$ select * from public.create_invitation('a0000000-0000-0000-0000-000000000001', 'viewer') $$,
  '42501', 'not_allowed_for_connected_app', 'keine Einladungen');

select lives_ok(
  $$ insert into public.ai_action_proposals (trip_id, tool, payload)
     values ('a0000000-0000-0000-0000-000000000001', 'propose_plan', '{}') $$,
  'Vorschlag zu einer Reise');
select lives_ok(
  $$ insert into public.ai_action_proposals (tool, payload) values ('propose_plan', '{}') $$,
  'Vorschlag für eine neue Reise');
select throws_ok(
  $$ update public.ai_action_proposals set status = 'confirmed' $$,
  '42501', 'not_allowed_for_connected_app', 'bestätigen kann die App nicht selbst');
reset role;

select tests.login('stranger');
select is((select count(*) from public.ai_action_proposals), 0::bigint, 'Fremde sehen keine Vorschläge');
reset role;
select tests.login('owner');
select is(tests.affected($$ update public.ai_action_proposals set status = 'rejected' where trip_id is null $$),
  1, 'der Benutzer selbst entscheidet');
select is((select count(*) from public.bookings), 1::bigint, 'und sieht weiter alles Eigene');
reset role;

select * from finish();
rollback;

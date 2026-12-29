-- Abgleich: Rechte, Konflikte und doppelt gesendete Vorgänge.
begin;
select plan(17);
select tests.seed();

create function tests.op(
  p_id integer, p_table text, p_record uuid, p_fields jsonb,
  p_base integer default 1, p_action text default 'update'
) returns jsonb language sql as $$
  select jsonb_build_object(
    'id', ('10000000-0000-0000-0000-' || lpad(p_id::text, 12, '0'))::uuid,
    'table', p_table, 'record_id', p_record, 'action', p_action,
    'base_version', p_base, 'fields', p_fields);
$$;
create function tests.apply(p_op jsonb) returns text language sql as $$
  select public.apply_sync_operations(jsonb_build_array(p_op)) -> 0 ->> 'status';
$$;
grant execute on all functions in schema tests to authenticated;

select tests.login('editor');
select is(
  tests.apply(tests.op(1, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"Offline"}')),
  'applied', 'Editor ändert einen Tag');
select is(
  tests.apply(tests.op(1, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"Offline"}')),
  'applied', 'erneutes Senden meldet dasselbe');
select is((select version from public.trip_days), 2, 'und ändert kein zweites Mal');
select is(
  tests.apply(tests.op(2, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"Veraltet"}')),
  'conflict', 'alte Basisversion ist ein Konflikt');
select is((select title from public.trip_days), 'Offline', 'nichts wird überschrieben');
select is(
  public.apply_sync_operations(jsonb_build_array(
    tests.op(3, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"x"}')))
    -> 0 -> 'server' ->> 'title',
  'Offline', 'der Konflikt nennt den Stand des Servers');
select is(
  tests.apply(tests.op(4, 'notes', '20000000-0000-0000-0000-000000000001',
    '{"trip_id":"a0000000-0000-0000-0000-000000000001","body":"Privat"}', null, 'insert')),
  'applied', 'offline angelegte Notiz');
select is(
  tests.apply(tests.op(5, 'trips', 'a0000000-0000-0000-0000-000000000001',
    '{"deleted_at":"2030-01-01T00:00:00Z"}', (select version from public.trips))),
  'rejected', 'Editor kann die Reise nicht löschen');
select is(
  tests.apply(tests.op(6, 'audit_log', gen_random_uuid(), '{"action":"x"}', null, 'insert')),
  'rejected', 'fremde Tabellen sind gesperrt');
select ok(
  public.pull_changes() -> 'changes' -> 'notes' @> '[{"body":"Privat"}]',
  'eigene private Notiz wird geliefert');
reset role;

select tests.login('viewer');
select is(
  tests.apply(tests.op(7, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"Nein"}', 2)),
  'rejected', 'Viewer ändert nichts');
select ok(
  not public.pull_changes() -> 'changes' -> 'notes' @> '[{"body":"Privat"}]',
  'fremde private Notiz bleibt verborgen');
reset role;

select tests.login('stranger');
select is(
  tests.apply(tests.op(8, 'trip_days', 'd0000000-0000-0000-0000-000000000001', '{"title":"Nein"}', 2)),
  'not_found', 'Fremde erfahren nichts über den Datensatz');
select is(public.pull_changes() -> 'trip_ids', '[]'::jsonb, 'und bekommen keine Reise');
select is(public.pull_changes() -> 'changes' -> 'places', null, 'und keine Orte');
reset role;

select ok(
  (public_cursor.c ->> 'cursor') ~ '^\d+$', 'der Stand ist eine Transaktionsnummer')
from (select tests.login('owner')) l, lateral (select public.pull_changes() as c) public_cursor;
reset role;

set local role anon;
select throws_ok('select public.pull_changes()', '42501', null, 'ohne Anmeldung kein Zugriff');
reset role;

select * from finish();
rollback;

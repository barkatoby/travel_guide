-- Import eines Reiseplans (ADR 0017): alles oder nichts, mit den Rechten des
-- Aufrufers.
begin;
select plan(7);
select tests.seed();

create function tests.op(p_table text, p_record uuid, p_action text, p_fields jsonb, p_base int default null)
returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid(), 'table', p_table, 'record_id', p_record,
    'action', p_action, 'fields', p_fields, 'base_version', p_base);
$$;
grant execute on function tests.op(text, uuid, text, jsonb, int) to authenticated;

create function tests.new_trip(p_id uuid) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'name', 'Import', 'currency', 'EUR',
    'country_codes', '[]'::jsonb, 'start_date', '2031-05-01', 'end_date', '2031-05-02');
$$;
grant execute on function tests.new_trip(uuid) to authenticated;

select tests.login('editor');
select lives_ok(
  $$ select public.import_trip_plan(
       tests.new_trip('a0000000-0000-0000-0000-000000000011'),
       (select jsonb_agg(tests.op('trip_days', gen_random_uuid(), 'insert',
          jsonb_build_object('trip_id', 'a0000000-0000-0000-0000-000000000011',
            'date', date '2031-05-01' + n)))
        from generate_series(0, 600) n)) $$,
  'mehr als 500 Vorgänge gehen in einem Aufruf');
select is(
  (select count(*) from public.trip_days where trip_id = 'a0000000-0000-0000-0000-000000000011'),
  601::bigint, 'alle Tage sind da');

select throws_ok(
  $$ select public.import_trip_plan(
       tests.new_trip('a0000000-0000-0000-0000-000000000012'),
       jsonb_build_array(tests.op('trip_days', gen_random_uuid(), 'insert',
         '{"trip_id": "a0000000-0000-0000-0000-0000000000ff", "date": "2031-05-01"}'))) $$,
  'P0001', 'import_rejected', 'ein abgelehnter Vorgang bricht alles ab');
select is(
  (select count(*) from public.trips where id = 'a0000000-0000-0000-0000-000000000012'),
  0::bigint, 'dann entsteht auch keine Reise');

select throws_ok(
  $$ select public.import_trip_plan(null, jsonb_build_array(tests.op(
       'trips', 'a0000000-0000-0000-0000-000000000001', 'update', '{"name": "Neu"}', 99))) $$,
  'P0001', 'import_conflict', 'eine veraltete Version bricht ab');
reset role;

select tests.login('viewer');
select throws_ok(
  $$ select public.import_trip_plan(null, jsonb_build_array(tests.op(
       'trips', 'a0000000-0000-0000-0000-000000000001', 'update', '{"name": "Neu"}', 1))) $$,
  'P0001', 'import_rejected', 'Betrachter importieren nichts');
reset role;

select set_config('role', 'anon', true);
select throws_ok(
  $$ select public.import_trip_plan(null, '[]') $$,
  '42501', null, 'ohne Anmeldung geht nichts');
reset role;

select * from finish();
rollback;

-- Kosten teilen: Plan je Kategorie, Rückzahlungen, Prozente.
begin;
select plan(8);
select tests.seed();

select tests.login('editor');
select lives_ok(
  $$ update public.trips set budget_plan = '{"fuel": 400, "camping": 250.5}'
     where id = 'a0000000-0000-0000-0000-000000000001' $$,
  'Editor plant je Kategorie');
select throws_ok(
  $$ update public.trips set budget_plan = '{"bogus": 1}'
     where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Unbekannte Kategorie');
select throws_ok(
  $$ update public.trips set budget_plan = '{"fuel": -1}'
     where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Kein negativer Betrag');
select throws_ok(
  $$ update public.trips set budget_plan = '{"fuel": "viel"}'
     where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Nur Zahlen');
select throws_ok(
  $$ insert into public.expenses (trip_id, category, amount, currency, spent_on, visibility, is_repayment)
     values ('a0000000-0000-0000-0000-000000000001', 'other', 5, 'EUR', '2030-01-01', 'private', true) $$,
  '23514', null, 'Eine Rückzahlung ist nie privat');
select throws_ok(
  $$ update public.expense_shares set percent = 101
     where expense_id = 'f0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Höchstens 100 Prozent');
-- Erst kopieren, dann lesen: dieselbe Anweisung sähe die neue Zeile nicht.
select public.duplicate_trip('a0000000-0000-0000-0000-000000000001', 'Kopie');
select is(
  (select budget_plan from public.trips where name = 'Kopie'),
  '{"fuel": 400, "camping": 250.5}'::jsonb, 'Die Kopie hat den Plan');
reset role;

select tests.login('viewer');
select is(
  tests.affected($$ update public.trips set budget_plan = '{"fuel": 1}'
    where id = 'a0000000-0000-0000-0000-000000000001' $$),
  0, 'Viewer plant nicht');
reset role;

select * from finish();
rollback;

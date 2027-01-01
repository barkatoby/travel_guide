-- Zahlung einer Buchung: nur Buchungen derselben Reise.
begin;
select plan(4);
select tests.seed();

insert into public.bookings (id, trip_id, kind, title)
values ('b0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-000000000001', 'ferry', 'Fähre');

select tests.login('editor');
select lives_ok(
  $$ insert into public.expenses (id, trip_id, category, amount, currency, spent_on, booking_id)
     values ('f0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-000000000001',
       'ferry', 5, 'EUR', '2030-01-01', 'b0000000-0000-0000-0000-0000000000f1') $$,
  'Ausgabe zur Buchung');
select throws_ok(
  $$ update public.expenses set booking_id = gen_random_uuid()
     where id = 'f0000000-0000-0000-0000-0000000000f1' $$,
  '23503', null, 'Die Buchung muss es in der Reise geben');
select is(
  (select pull_changes() -> 'changes' -> 'expenses' @>
    '[{"booking_id": "b0000000-0000-0000-0000-0000000000f1"}]'),
  true, 'Der Abgleich liefert die Verknüpfung');
reset role;

delete from public.bookings where id = 'b0000000-0000-0000-0000-0000000000f1';
select is(
  (select booking_id from public.expenses where id = 'f0000000-0000-0000-0000-0000000000f1'),
  null, 'Ohne Buchung bleibt die Ausgabe');

select * from finish();
rollback;

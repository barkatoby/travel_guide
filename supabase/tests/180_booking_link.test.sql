-- Link einer Buchung: nur http und https.
begin;
select plan(3);
select tests.seed();

select tests.login('editor');
select lives_ok(
  $$ insert into public.bookings (trip_id, kind, title, url)
     values ('a0000000-0000-0000-0000-000000000001', 'accommodation', 'Platz',
       'https://beispiel.de/platz') $$,
  'https ist erlaubt');
select throws_ok(
  $$ update public.bookings set url = 'javascript:alert(1)' where title = 'Platz' $$,
  '23514', null, 'Kein javascript:');
select is(
  (select pull_changes() -> 'changes' -> 'bookings' @>
    '[{"url": "https://beispiel.de/platz"}]'),
  true, 'Der Abgleich liefert den Link');
reset role;

select * from finish();
rollback;

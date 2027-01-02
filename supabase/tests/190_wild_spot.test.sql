-- Freistehplätze: eine kopierte Reise behält Kennzeichnung, Sterne und Art.
begin;
select plan(2);
select tests.seed();

select tests.login('editor');
select lives_ok(
  $$ update public.places set wild_spot = true, research_rating = 4, activity_kind = 'hiking'
     where id = 'b0000000-0000-0000-0000-000000000001' $$,
  'Editor kennzeichnet einen Freistehplatz');
select public.duplicate_trip('a0000000-0000-0000-0000-000000000001', 'Kopie');
select is(
  (select count(*)::int from public.places
   where wild_spot and research_rating = 4 and activity_kind = 'hiking'),
  2, 'Die Kopie behält alle drei Angaben');
reset role;

select * from finish();
rollback;

-- Versionierung und Geosuche.
begin;
select plan(9);
select tests.seed();

select tests.login('owner');
select is((select version from public.trip_days), 2 - 1, 'neue Zeile beginnt bei Version 1');
update public.trip_days set title = 'Ankunft', version = 99, updated_by = tests.uid('stranger');
select is((select version from public.trip_days), 2, 'der Server zählt die Version');
select is((select updated_by from public.trip_days), tests.uid('owner'), 'und setzt den Bearbeiter');
select isnt_empty($$ select 1 from public.places_within_radius(10, 50.001, 500) $$, 'Ort im Umkreis');
select is_empty($$ select 1 from public.places_within_radius(10, 51, 500) $$, 'außerhalb des Umkreises');
select isnt_empty($$ select 1 from public.places_in_bounds(9, 49, 11, 51) $$, 'Ort im Ausschnitt');
reset role;

select tests.login('stranger');
select is_empty($$ select 1 from public.places_within_radius(10, 50, 500) $$, 'Umkreissuche beachtet RLS');
select is_empty($$ select 1 from public.places_in_bounds(9, 49, 11, 51) $$, 'Ausschnittsuche beachtet RLS');
select is_empty($$ select 1 from public.profiles where id <> tests.uid('stranger') $$, 'Fremde sehen keine Profile');
reset role;

select * from finish();
rollback;

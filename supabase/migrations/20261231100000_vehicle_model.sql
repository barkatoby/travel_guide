-- Gewähltes Fahrzeugmodell und eigene Reifenangaben. Die Herstellerangaben
-- selbst stehen als Katalog im Programm (src/domain/vehicle-models.ts).

alter table public.vehicles
  add column model text check (char_length(model) <= 60),
  add column tyre_size text check (char_length(tyre_size) <= 40),
  add column tyre_front_bar numeric(3, 2) check (tyre_front_bar between 0.5 and 6),
  add column tyre_rear_bar numeric(3, 2) check (tyre_rear_bar between 0.5 and 6);

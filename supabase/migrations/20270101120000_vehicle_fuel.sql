-- Verbrauch und Tankgröße, aus denen die App Tankstopps berechnet.

alter table public.vehicles
  add column consumption_l_100km numeric(4, 1)
    check (consumption_l_100km between 1 and 60),
  add column tank_l numeric(5, 1) check (tank_l between 5 and 500);

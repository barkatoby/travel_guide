-- Eine Ausgabe kann die Zahlung einer Buchung sein. So zählt das Budget
-- gebuchte Beträge, ohne sie nach der Zahlung doppelt zu rechnen.

alter table public.bookings add constraint bookings_trip_id_id_key unique (trip_id, id);

alter table public.expenses add column booking_id uuid;
alter table public.expenses add foreign key (trip_id, booking_id)
  references public.bookings (trip_id, id) on delete set null (booking_id);
create index on public.expenses (trip_id, booking_id);

-- Link zu einer Buchung, etwa die Seite des Campingplatzes. Er wird in der App
-- angetippt, deshalb nur http und https.

alter table public.bookings add column url text
  check (url ~* '^https?://\S+$' and length(url) <= 2000);

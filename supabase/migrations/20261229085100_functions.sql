-- Datenbankfunktionen (docs/API_DESIGN.md).

-- Legt Reise und Owner-Mitgliedschaft gemeinsam an. Die ID vergibt der Client.
create function public.create_trip(
  p_name text,
  p_id uuid default gen_random_uuid(),
  p_description text default null,
  p_start_date date default null,
  p_end_date date default null,
  p_travel_type text default null,
  p_budget numeric default null,
  p_currency text default 'EUR',
  p_country_codes text[] default '{}'
)
returns public.trips language plpgsql security definer set search_path = '' as $$
declare
  trip public.trips;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.trips
    (id, name, description, start_date, end_date, travel_type, budget, currency, country_codes, created_by)
  values
    (p_id, p_name, p_description, p_start_date, p_end_date, p_travel_type, p_budget, p_currency,
     p_country_codes, auth.uid())
  returning * into trip;
  insert into public.trip_members (trip_id, user_id, role) values (trip.id, auth.uid(), 'owner');
  return trip;
end;
$$;

-- Erzeugt eine Einladung. Das Token wird nur dieses eine Mal ausgegeben,
-- gespeichert wird sein Hash.
create function public.create_invitation(
  p_trip_id uuid,
  p_role public.trip_role,
  p_email text default null,
  p_valid_for interval default interval '7 days'
)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  new_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if p_trip_id is null or not exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_valid_for is null or p_valid_for <= interval '0' or p_valid_for > interval '30 days' then
    raise exception 'invalid_validity' using errcode = '22023';
  end if;
  return query
    insert into public.trip_invitations as i (trip_id, role, email, token_hash, expires_at, created_by)
    values (p_trip_id, p_role, nullif(lower(btrim(p_email)), ''),
      extensions.digest(new_token, 'sha256'), now() + p_valid_for, auth.uid())
    returning i.id, new_token, i.expires_at;
end;
$$;

-- Löst eine Einladung ein. Sie gilt genau einmal. Alle Ablehnungen melden
-- denselben Fehler, damit sich nichts über fremde Einladungen erfahren lässt.
create function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invitation public.trip_invitations;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into invitation from public.trip_invitations
  where token_hash = extensions.digest(p_token, 'sha256')
  for update;

  if not found
     or invitation.revoked_at is not null
     or invitation.accepted_at is not null
     or invitation.expires_at <= now()
     or (invitation.email is not null and not exists (
       select 1 from auth.users u
       where u.id = auth.uid()
         and lower(u.email) = invitation.email
         and u.email_confirmed_at is not null
     )) then
    raise exception 'invitation_invalid' using errcode = '22023';
  end if;

  -- Wer schon Mitglied ist, behält seine Rolle.
  insert into public.trip_members (trip_id, user_id, role)
  values (invitation.trip_id, auth.uid(), invitation.role)
  on conflict (trip_id, user_id) do nothing;

  update public.trip_invitations
  set accepted_at = now(), accepted_by = auth.uid()
  where id = invitation.id;

  return invitation.trip_id;
end;
$$;

-- Geosuche mit den Rechten des Aufrufers: RLS gilt.
create function public.places_within_radius(p_lng double precision, p_lat double precision, p_radius_m double precision)
returns setof public.places language sql stable security invoker set search_path = '' as $$
  select p.* from public.places p
  where p.deleted_at is null
    and extensions.st_dwithin(
      p.location::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
      p_radius_m)
  order by extensions.st_distance(
    p.location::extensions.geography,
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography);
$$;

create function public.places_in_bounds(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision)
returns setof public.places language sql stable security invoker set search_path = '' as $$
  select p.* from public.places p
  where p.deleted_at is null
    and p.location operator(extensions.&&) extensions.st_makeenvelope(p_west, p_south, p_east, p_north, 4326);
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.create_trip(text, uuid, text, date, date, text, numeric, text, text[]),
  public.create_invitation(uuid, public.trip_role, text, interval),
  public.accept_invitation(text),
  public.places_within_radius(double precision, double precision, double precision),
  public.places_in_bounds(double precision, double precision, double precision, double precision)
to authenticated;

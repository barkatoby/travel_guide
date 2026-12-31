-- Verbundene Apps wie Claude (ADR 0021). Ihr OAuth-Token ist ein normales
-- Benutzer-Token mit dem Anspruch client_id. Solche Tokens lesen nur die
-- Reiseplanung und legen nur Vorschläge an.

create function private.is_oauth_client()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'client_id', '') <> '';
$$;
grant execute on function private.is_oauth_client() to authenticated;

-- Schreiben ---------------------------------------------------------------
-- Trigger statt Policies: Sie greifen auch in security-definer-Funktionen.

create function private.block_oauth_client()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_oauth_client() then
    raise exception 'not_allowed_for_connected_app' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys' loop
    execute format(
      'create trigger a_block_oauth before %s on public.%I for each row execute function private.block_oauth_client()',
      case when t.tablename = 'ai_action_proposals' then 'update or delete'
           else 'insert or update or delete' end,
      t.tablename);
  end loop;
end;
$$;

-- Lesen -------------------------------------------------------------------

do $$
declare
  t record;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and tablename <> all (array[
      'trips', 'trip_days', 'trip_places', 'places', 'sources', 'routes', 'route_stops',
      'place_categories', 'ai_action_proposals', 'trip_members', 'spatial_ref_sys'])
  loop
    execute format(
      'create policy no_oauth_read on public.%I as restrictive for select to authenticated using (not (select private.is_oauth_client()))',
      t.tablename);
  end loop;
end;
$$;

-- Von den Mitgliedschaften nur die eigene: die Rolle, sonst niemand.
create policy oauth_own_membership on public.trip_members as restrictive for select to authenticated
  using (not (select private.is_oauth_client()) or user_id = (select auth.uid()));

create policy no_oauth_files on storage.objects as restrictive for all to authenticated
  using (not (select private.is_oauth_client()))
  with check (not (select private.is_oauth_client()));

-- Vorschläge --------------------------------------------------------------
-- Ein Vorschlag für eine neue Reise hat noch keine trip_id.

alter table public.ai_action_proposals alter column trip_id drop not null;
alter table public.ai_action_proposals
  add constraint ai_action_proposals_payload_size check (octet_length(payload::text) <= 1500000);

drop policy own_read on public.ai_action_proposals;
drop policy own_edit on public.ai_action_proposals;
drop policy own_add on public.ai_action_proposals;

create policy own_read on public.ai_action_proposals for select to authenticated
  using (user_id = (select auth.uid())
    and (trip_id is null or trip_id in (select private.my_trip_ids())));
create policy own_edit on public.ai_action_proposals for update to authenticated
  using (user_id = (select auth.uid())
    and (trip_id is null or trip_id in (select private.my_trip_ids())))
  with check (user_id = (select auth.uid())
    and (trip_id is null or trip_id in (select private.my_trip_ids())));
create policy own_add on public.ai_action_proposals for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending'
    and (trip_id is null or trip_id in (select private.my_trip_ids())));

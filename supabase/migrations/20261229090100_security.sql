-- Hilfsfunktionen, Trigger, Row Level Security und Rechte (docs/adr/0003).

-- Das Schema private wird von der API nicht angeboten.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Funktionen in public sind für die API nur ausführbar, wenn es ausdrücklich
-- erlaubt wird.
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- Hilfsfunktionen ---------------------------------------------------------
-- security definer, damit sich Policies auf trip_members nicht selbst aufrufen.

create function private.my_trip_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select trip_id from public.trip_members where user_id = (select auth.uid());
$$;

create function private.my_editable_trip_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select trip_id from public.trip_members
  where user_id = (select auth.uid()) and role in ('owner', 'editor');
$$;

create function private.my_owned_trip_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select trip_id from public.trip_members
  where user_id = (select auth.uid()) and role = 'owner';
$$;

create function private.my_co_member_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select other.user_id
  from public.trip_members mine
  join public.trip_members other on other.trip_id = mine.trip_id
  where mine.user_id = (select auth.uid());
$$;

-- Orte, die über eine meiner Reisen sichtbar sind.
create function private.my_linked_place_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select tp.place_id
  from public.trip_places tp
  join public.trip_members m on m.trip_id = tp.trip_id
  where m.user_id = (select auth.uid()) and tp.deleted_at is null;
$$;

create function private.can_see_place(p_place_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.places p
    where p.id = p_place_id
      and (p.created_by = (select auth.uid())
        or p.id in (select private.my_linked_place_ids()))
  );
$$;

-- Ändern darf, wer in keiner Reise mit diesem Ort nur Viewer ist und entweder
-- in einer davon Owner oder Editor ist, oder den Ort angelegt hat, solange er
-- noch in keiner Reise liegt.
create function private.can_edit_place(p_place_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with links as (
    select m.role
    from public.trip_places tp
    left join public.trip_members m
      on m.trip_id = tp.trip_id and m.user_id = (select auth.uid())
    where tp.place_id = p_place_id and tp.deleted_at is null
  )
  select not exists (select 1 from links where role = 'viewer')
    and (
      exists (select 1 from links where role in ('owner', 'editor'))
      or (
        not exists (select 1 from links)
        and exists (
          select 1 from public.places
          where id = p_place_id and created_by = (select auth.uid())
        )
      )
    );
$$;

grant execute on all functions in schema private to authenticated;

-- Trigger -----------------------------------------------------------------

-- Setzt die Verwaltungsspalten. Angaben des Clients dazu werden verworfen.
create function private.touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
  else
    new.version := old.version + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.change_xid := pg_current_xact_id();
  return new;
end;
$$;

-- Der Ersteller ist immer der angemeldete Benutzer.
create function private.set_creator()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

-- Die genannten Spalten sind nach dem Anlegen unveränderlich.
create function private.forbid_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  col text;
  old_row jsonb := to_jsonb(old);
  new_row jsonb := to_jsonb(new);
begin
  foreach col in array tg_argv loop
    if (old_row -> col) is distinct from (new_row -> col) then
      -- Ausnahme: Verweis auf ein gerade gelöschtes Konto wird geleert.
      if col = 'created_by' and new_row ->> col is null
         and not exists (select 1 from public.profiles where id = (old_row ->> col)::uuid) then
        continue;
      end if;
      raise exception 'column_immutable: %', col using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

-- Privates darf geteilt, Geteiltes nicht wieder privat werden: andere Geräte
-- hätten es bereits geladen. Die Sichtbarkeit ändert nur der Ersteller.
create function private.guard_visibility()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.visibility is distinct from old.visibility
     and (old.visibility = 'shared' or old.created_by is distinct from auth.uid()) then
    raise exception 'visibility_locked' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function private.guard_trip_deletion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deleted_at is distinct from old.deleted_at and auth.uid() is not null
     and new.id not in (select private.my_owned_trip_ids()) then
    raise exception 'only_owner_can_delete_trip' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Ein Ort darf in Reisedaten nur vorkommen, wenn er zur Reise gehört.
-- Private Einträge dürfen zusätzlich auf jeden sichtbaren Ort zeigen.
create function private.check_place_refs()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  col text;
  new_row jsonb := to_jsonb(new);
  place uuid;
begin
  foreach col in array tg_argv loop
    place := (new_row ->> col)::uuid;
    continue when place is null or auth.uid() is null;
    continue when tg_op = 'UPDATE' and (to_jsonb(old) ->> col) is not distinct from (new_row ->> col);
    if exists (
      select 1 from public.trip_places
      where trip_id = new.trip_id and place_id = place and deleted_at is null
    ) then
      continue;
    end if;
    if (new_row ->> 'visibility') = 'private' and private.can_see_place(place) then
      continue;
    end if;
    raise exception 'place_not_in_trip' using errcode = '42501';
  end loop;
  return new;
end;
$$;

-- Zahlende und Beteiligte müssen Mitglied der Reise sein.
create function private.check_member_refs()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  person uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if person is null or auth.uid() is null
     or (tg_op = 'UPDATE' and (to_jsonb(old) ->> tg_argv[0])::uuid is not distinct from person) then
    return new;
  end if;
  if not exists (
    select 1 from public.trip_members where trip_id = new.trip_id and user_id = person
  ) then
    raise exception 'not_a_trip_member' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Eine Reise behält immer mindestens einen Owner.
create function private.keep_one_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- Sperrt die Reise, damit sich zwei Owner nicht gleichzeitig entfernen.
    perform 1 from public.trips where id = old.trip_id for update;
    -- Wird die ganze Reise gelöscht, ist sie hier schon verschwunden.
    if found and not exists (
      select 1 from public.trip_members
      where trip_id = old.trip_id and role = 'owner' and id <> old.id
    ) then
      raise exception 'trip_needs_owner' using errcode = '23514';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create function private.guard_proposal()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status
     and not (
       (old.status = 'pending' and new.status in ('confirmed', 'rejected'))
       or (old.status = 'confirmed' and new.status in ('executed', 'failed'))
     ) then
    raise exception 'invalid_proposal_transition' using errcode = '23514';
  end if;
  return new;
end;
$$;

create function private.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(coalesce(new, old));
  trip uuid := (row_data ->> 'trip_id')::uuid;
begin
  -- Beim Löschen der ganzen Reise gibt es nichts mehr zu protokollieren.
  if exists (select 1 from public.trips where id = trip) then
    insert into public.audit_log (trip_id, actor_id, action, table_name, record_id, details)
    values (trip, auth.uid(), lower(tg_op), tg_table_name, (row_data ->> 'id')::uuid,
      jsonb_strip_nulls(jsonb_build_object('role', row_data ->> 'role', 'user_id', row_data ->> 'user_id')));
  end if;
  return null;
end;
$$;

create function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Beim Löschen eines Kontos gehen private Einträge und Reisen mit, die niemand
-- sonst nutzt. Gemeinsame Einträge bleiben den anderen erhalten.
create function private.delete_private_data()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.media where created_by = old.id and visibility = 'private';
  delete from public.journal_entries where created_by = old.id and visibility = 'private';
  delete from public.notes where created_by = old.id and visibility = 'private';
  delete from public.expenses where created_by = old.id and visibility = 'private';
  delete from public.trips t
  where exists (select 1 from public.trip_members where trip_id = t.id and user_id = old.id)
    and not exists (select 1 from public.trip_members where trip_id = t.id and user_id <> old.id);
  return old;
end;
$$;

create trigger delete_private_data
  before delete on public.profiles
  for each row execute function private.delete_private_data();

-- Triggernamen bestimmen die Reihenfolge: a_ vor b_ vor z_.
do $$
declare
  t text;
begin
  -- Verwaltungsspalten
  foreach t in array array[
    'profiles', 'trips', 'trip_members', 'trip_regions', 'places', 'trip_days', 'trip_places',
    'place_user_data', 'accommodations', 'sources', 'routes', 'route_stops', 'activities',
    'bookings', 'expenses', 'expense_shares', 'notes', 'journal_entries', 'media'
  ] loop
    execute format(
      'create trigger z_touch before insert or update on public.%I for each row execute function private.touch()', t);
  end loop;

  foreach t in array array['trips', 'places', 'expenses', 'notes', 'journal_entries', 'media'] loop
    execute format(
      'create trigger b_set_creator before insert on public.%I for each row execute function private.set_creator()', t);
  end loop;

  foreach t in array array['expenses', 'notes', 'journal_entries', 'media'] loop
    execute format(
      'create trigger a_guard_visibility before update on public.%I for each row execute function private.guard_visibility()', t);
  end loop;
end;
$$;

do $$
declare
  spec record;
begin
  for spec in
    select * from (values
      ('profiles', '''id'''),
      ('trips', '''id'', ''created_by'''),
      ('trip_members', '''id'', ''trip_id'', ''user_id'''),
      ('trip_regions', '''id'', ''trip_id'''),
      ('places', '''id'', ''created_by'''),
      ('trip_days', '''id'', ''trip_id'''),
      ('trip_places', '''id'', ''trip_id'', ''place_id'''),
      ('place_user_data', '''id'', ''place_id'', ''user_id'''),
      ('accommodations', '''id'', ''place_id'''),
      ('sources', '''id'', ''place_id'''),
      ('routes', '''id'', ''trip_id'''),
      ('route_stops', '''id'', ''trip_id'', ''route_id'''),
      ('activities', '''id'', ''trip_id'''),
      ('bookings', '''id'', ''trip_id'''),
      ('expenses', '''id'', ''trip_id'', ''created_by'''),
      ('expense_shares', '''id'', ''trip_id'', ''expense_id'', ''user_id'''),
      ('notes', '''id'', ''trip_id'', ''created_by'''),
      ('journal_entries', '''id'', ''trip_id'', ''created_by'''),
      ('media', '''id'', ''trip_id'', ''created_by'', ''journal_entry_id'''),
      ('ai_research_jobs', '''id'', ''trip_id'', ''user_id'''),
      ('ai_action_proposals', '''id'', ''trip_id'', ''user_id'', ''job_id'', ''tool'', ''payload''')
    ) as s (table_name, columns)
  loop
    execute format(
      'create trigger a_immutable before update on public.%I for each row execute function private.forbid_change(%s)',
      spec.table_name, spec.columns);
  end loop;
end;
$$;

create trigger b_guard_deletion before update on public.trips
  for each row execute function private.guard_trip_deletion();
create trigger b_keep_one_owner before update or delete on public.trip_members
  for each row execute function private.keep_one_owner();
create trigger b_guard_proposal before update on public.ai_action_proposals
  for each row execute function private.guard_proposal();

create trigger b_check_places before insert or update on public.trip_days
  for each row execute function private.check_place_refs('start_place_id', 'end_place_id', 'overnight_place_id');
create trigger b_check_places before insert or update on public.route_stops
  for each row execute function private.check_place_refs('place_id');
create trigger b_check_places before insert or update on public.activities
  for each row execute function private.check_place_refs('place_id');
create trigger b_check_places before insert or update on public.bookings
  for each row execute function private.check_place_refs('place_id');
create trigger c_check_places before insert or update on public.notes
  for each row execute function private.check_place_refs('place_id');
create trigger c_check_places before insert or update on public.journal_entries
  for each row execute function private.check_place_refs('place_id');
create trigger c_check_payer before insert or update on public.expenses
  for each row execute function private.check_member_refs('paid_by');
create trigger c_check_participant before insert or update on public.expense_shares
  for each row execute function private.check_member_refs('user_id');

create trigger audit after insert or update or delete on public.trip_members
  for each row execute function private.audit();
create trigger audit after insert or update on public.trip_invitations
  for each row execute function private.audit();

-- Rechte auf Tabellenebene -------------------------------------------------
-- Ohne Anmeldung gibt es keinen Zugriff. Angemeldete erhalten nur, was unten
-- steht; welche Zeilen sichtbar sind, entscheiden die Policies.

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

grant select on public.profiles to authenticated;
grant update (display_name, locale, default_currency) on public.profiles to authenticated;

grant select on public.regions, public.place_categories, public.offline_packages to authenticated;

grant select, update, delete on public.trips to authenticated;
grant select, delete on public.trip_members to authenticated;
grant update (role) on public.trip_members to authenticated;
grant select (id, trip_id, role, email, expires_at, accepted_at, accepted_by, revoked_at, created_by, created_at)
  on public.trip_invitations to authenticated;
grant update (revoked_at) on public.trip_invitations to authenticated;

-- Synchronisierte Tabellen: kein delete, gelöscht wird über deleted_at.
grant select, insert, update on
  public.trip_regions, public.places, public.trip_days, public.trip_places, public.place_user_data,
  public.accommodations, public.sources, public.routes, public.route_stops, public.activities,
  public.bookings, public.expenses, public.expense_shares, public.notes, public.journal_entries,
  public.media
to authenticated;

grant select, insert on public.sync_operations to authenticated;
grant select, insert, update on public.ai_research_jobs, public.ai_action_proposals to authenticated;
grant select on public.audit_log to authenticated;

-- Policies -----------------------------------------------------------------

create policy read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select private.my_co_member_ids()));
create policy update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy read on public.regions for select to authenticated using (true);
create policy read on public.place_categories for select to authenticated using (true);
create policy read on public.offline_packages for select to authenticated using (true);

create policy read on public.trips for select to authenticated
  using (id in (select private.my_trip_ids()));
create policy edit on public.trips for update to authenticated
  using (id in (select private.my_editable_trip_ids()))
  with check (id in (select private.my_editable_trip_ids()));
create policy remove on public.trips for delete to authenticated
  using (id in (select private.my_owned_trip_ids()));

create policy read on public.trip_members for select to authenticated
  using (trip_id in (select private.my_trip_ids()));
create policy manage on public.trip_members for update to authenticated
  using (trip_id in (select private.my_owned_trip_ids()))
  with check (trip_id in (select private.my_owned_trip_ids()));
create policy remove_or_leave on public.trip_members for delete to authenticated
  using (user_id = (select auth.uid()) or trip_id in (select private.my_owned_trip_ids()));

create policy read on public.trip_invitations for select to authenticated
  using (trip_id in (select private.my_owned_trip_ids()));
create policy revoke_invitation on public.trip_invitations for update to authenticated
  using (trip_id in (select private.my_owned_trip_ids()))
  with check (trip_id in (select private.my_owned_trip_ids()) and revoked_at is not null);

-- Gemeinsame Reisedaten: alle Mitglieder lesen, Owner und Editoren ändern.
do $$
declare
  t text;
begin
  foreach t in array array[
    'trip_regions', 'trip_days', 'trip_places', 'routes', 'route_stops', 'activities', 'bookings'
  ] loop
    execute format(
      'create policy read on public.%I for select to authenticated using (trip_id in (select private.my_trip_ids()))', t);
    if t <> 'trip_places' then
      execute format(
        'create policy add on public.%I for insert to authenticated with check (trip_id in (select private.my_editable_trip_ids()))', t);
    end if;
    execute format(
      'create policy edit on public.%I for update to authenticated using (trip_id in (select private.my_editable_trip_ids())) with check (trip_id in (select private.my_editable_trip_ids()))', t);
  end loop;
end;
$$;

-- Zuordnen darf nur, wer den Ort auch ändern darf. Sonst könnte sich jemand
-- über eine eigene Reise Rechte an einem fremden Ort verschaffen.
create policy add on public.trip_places for insert to authenticated
  with check (
    trip_id in (select private.my_editable_trip_ids())
    and private.can_edit_place(place_id)
  );

create policy read on public.places for select to authenticated
  using (created_by = (select auth.uid()) or id in (select private.my_linked_place_ids()));
create policy add on public.places for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy edit on public.places for update to authenticated
  using (private.can_edit_place(id)) with check (private.can_edit_place(id));

do $$
declare
  t text;
begin
  foreach t in array array['accommodations', 'sources'] loop
    execute format(
      'create policy read on public.%I for select to authenticated using (private.can_see_place(place_id))', t);
    execute format(
      'create policy add on public.%I for insert to authenticated with check (private.can_edit_place(place_id))', t);
    execute format(
      'create policy edit on public.%I for update to authenticated using (private.can_edit_place(place_id)) with check (private.can_edit_place(place_id))', t);
  end loop;
end;
$$;

create policy read on public.place_user_data for select to authenticated
  using (user_id = (select auth.uid()));
create policy add on public.place_user_data for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_place(place_id));
create policy edit on public.place_user_data for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Einträge mit Sichtbarkeit: Privates gehört allein dem Ersteller, auch ein
-- Owner sieht es nicht. Wer die Reise verlässt, verliert den Zugriff.
do $$
declare
  t text;
  visible constant text := $p$
    trip_id in (select private.my_trip_ids())
    and (visibility = 'shared' or created_by = (select auth.uid()))
  $p$;
  writable constant text := $p$
    (visibility = 'shared' and trip_id in (select private.my_editable_trip_ids()))
    or (visibility = 'private' and created_by = (select auth.uid())
        and trip_id in (select private.my_trip_ids()))
  $p$;
begin
  foreach t in array array['expenses', 'notes', 'journal_entries', 'media'] loop
    execute format('create policy read on public.%I for select to authenticated using (%s)', t, visible);
    execute format('create policy add on public.%I for insert to authenticated with check (%s)', t, writable);
    execute format('create policy edit on public.%I for update to authenticated using (%s) with check (%s)', t, writable, writable);
  end loop;
end;
$$;

-- Medien eines Journaleintrags sind nie sichtbarer als der Eintrag selbst.
create policy entry_visible on public.media as restrictive for select to authenticated
  using (
    journal_entry_id is null
    or exists (select 1 from public.journal_entries e where e.id = journal_entry_id)
  );
create policy entry_visible_on_add on public.media as restrictive for insert to authenticated
  with check (
    journal_entry_id is null
    or exists (select 1 from public.journal_entries e where e.id = journal_entry_id)
  );

-- Anteile folgen der Ausgabe: die Unterabfragen unterliegen deren Policies.
create policy read on public.expense_shares for select to authenticated
  using (exists (select 1 from public.expenses e where e.id = expense_id));
create policy add on public.expense_shares for insert to authenticated
  with check (exists (
    select 1 from public.expenses e
    where e.id = expense_id
      and (e.created_by = (select auth.uid()) and e.visibility = 'private'
        or e.visibility = 'shared' and e.trip_id in (select private.my_editable_trip_ids()))
  ));
create policy edit on public.expense_shares for update to authenticated
  using (exists (
    select 1 from public.expenses e
    where e.id = expense_id
      and (e.created_by = (select auth.uid()) and e.visibility = 'private'
        or e.visibility = 'shared' and e.trip_id in (select private.my_editable_trip_ids()))
  ));

create policy own_read on public.sync_operations for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_add on public.sync_operations for insert to authenticated
  with check (user_id = (select auth.uid()));

do $$
declare
  t text;
  own constant text := 'user_id = (select auth.uid()) and trip_id in (select private.my_trip_ids())';
begin
  foreach t in array array['ai_research_jobs', 'ai_action_proposals'] loop
    execute format('create policy own_read on public.%I for select to authenticated using (%s)', t, own);
    execute format('create policy own_edit on public.%I for update to authenticated using (%s) with check (%s)', t, own, own);
  end loop;
  execute format('create policy own_add on public.ai_research_jobs for insert to authenticated with check (%s)', own);
  -- Ein neuer Vorschlag ist immer unentschieden.
  execute format('create policy own_add on public.ai_action_proposals for insert to authenticated with check (%s and status = ''pending'')', own);
end;
$$;

create policy owner_read on public.audit_log for select to authenticated
  using (trip_id in (select private.my_owned_trip_ids()));

-- Packliste und offene Punkte je Reise. Alle Mitglieder lesen, Owner und
-- Editoren ändern; gelöscht wird wie überall über deleted_at.

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null check (kind in ('packing', 'todo')),
  category text check (char_length(btrim(category)) between 1 and 100),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id()
);
create index on public.checklist_items (trip_id, change_xid);

alter table public.checklist_items enable row level security;
grant select, insert, update on public.checklist_items to authenticated;

create policy read on public.checklist_items for select to authenticated
  using (trip_id in (select private.my_trip_ids()));
create policy add on public.checklist_items for insert to authenticated
  with check (trip_id in (select private.my_editable_trip_ids()));
create policy edit on public.checklist_items for update to authenticated
  using (trip_id in (select private.my_editable_trip_ids()))
  with check (trip_id in (select private.my_editable_trip_ids()));

create trigger a_immutable before update on public.checklist_items
  for each row execute function private.forbid_change('id', 'trip_id');
create trigger z_touch before insert or update on public.checklist_items
  for each row execute function private.touch();

create or replace function private.synced_tables()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'profiles', 'trips', 'trip_members', 'trip_regions', 'places', 'trip_days', 'trip_places',
    'place_user_data', 'accommodations', 'sources', 'routes', 'route_stops', 'activities',
    'bookings', 'expenses', 'expense_shares', 'notes', 'journal_entries', 'media',
    'checklist_items'
  ];
$$;

-- Wie bisher, zusätzlich mit Packliste.
create or replace function public.duplicate_trip(p_trip_id uuid, p_name text, p_start_date date default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  source public.trips;
  target uuid := gen_random_uuid();
  shift integer;
begin
  select * into source from public.trips where id = p_trip_id and deleted_at is null;
  if source.id is null or not exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip_id and m.user_id = auth.uid() and m.role in ('owner', 'editor')
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  shift := coalesce(p_start_date - source.start_date, 0);

  perform public.create_trip(
    p_name := p_name,
    p_id := target,
    p_description := source.description,
    p_start_date := coalesce(p_start_date, source.start_date),
    p_end_date := case
      when source.end_date is null then null
      when source.start_date is null then
        greatest(source.end_date, p_start_date)
      else source.end_date + shift
    end,
    p_travel_type := source.travel_type,
    p_budget := source.budget,
    p_currency := source.currency,
    p_country_codes := source.country_codes
  );

  insert into public.trip_regions (trip_id, region_id, name)
  select target, region_id, name from public.trip_regions
  where trip_id = p_trip_id and deleted_at is null;

  -- Zuerst die Orte: Tage dürfen nur auf Orte der Reise zeigen.
  insert into public.trip_places (trip_id, place_id, planning_status, position)
  select target, tp.place_id,
    case when tp.planning_status = 'visited' then 'planned'::public.planning_status
         else tp.planning_status end,
    tp.position
  from public.trip_places tp
  join public.places p on p.id = tp.place_id and p.deleted_at is null
  where tp.trip_id = p_trip_id and tp.deleted_at is null;

  insert into public.trip_days
    (trip_id, date, position, title, notes, start_place_id, end_place_id, overnight_place_id)
  select target, d.date + shift, d.position, d.title, d.notes,
    s.place_id, e.place_id, o.place_id
  from public.trip_days d
  left join public.trip_places s on s.trip_id = target and s.place_id = d.start_place_id
  left join public.trip_places e on e.trip_id = target and e.place_id = d.end_place_id
  left join public.trip_places o on o.trip_id = target and o.place_id = d.overnight_place_id
  where d.trip_id = p_trip_id and d.deleted_at is null;

  update public.trip_places copy
  set trip_day_id = new_day.id
  from public.trip_places old
  join public.trip_days old_day on old_day.id = old.trip_day_id and old_day.deleted_at is null
  join public.trip_days new_day on new_day.trip_id = target and new_day.date = old_day.date + shift
  where copy.trip_id = target and old.trip_id = p_trip_id
    and old.place_id = copy.place_id and old.deleted_at is null;

  -- Die Packliste gehört zur Vorlage, beginnt aber wieder ungepackt.
  insert into public.checklist_items (trip_id, kind, category, title)
  select target, kind, category, title from public.checklist_items
  where trip_id = p_trip_id and kind = 'packing' and deleted_at is null;

  return target;
end;
$$;

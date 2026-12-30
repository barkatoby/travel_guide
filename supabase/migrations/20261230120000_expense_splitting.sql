-- Kosten teilen und abrechnen: Rückzahlungen, Anteile in Prozent und ein
-- geplantes Budget je Kategorie.

alter table public.expenses add column is_repayment boolean not null default false;
alter table public.expenses add constraint expenses_repayment_shared
  check (not is_repayment or visibility = 'shared');

alter table public.expense_shares add column percent numeric(5, 2)
  check (percent >= 0 and percent <= 100);

-- Kategorie -> Euro, für alle Personen und die ganze Reise.
create function private.is_budget_plan(plan jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(plan) <> 'object' then false else not exists (
    select 1 from jsonb_each(plan) e
    where e.key not in
        ('fuel', 'ferry', 'toll', 'camping', 'accommodation', 'food', 'activity', 'other')
      or case when jsonb_typeof(e.value) = 'number' then e.value::numeric < 0 else true end
  ) end
$$;
grant execute on function private.is_budget_plan(jsonb) to authenticated;

alter table public.trips add column budget_plan jsonb
  check (budget_plan is null or private.is_budget_plan(budget_plan));

-- Die Kopie einer Reise nimmt den Plan mit.
create or replace function public.duplicate_trip(p_trip_id uuid, p_name text, p_start_date date default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  source public.trips;
  target uuid := gen_random_uuid();
  shift integer;
  -- Zuordnung alter zu neuer Orts-ID.
  copies jsonb;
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

  update public.trips set budget_plan = source.budget_plan
  where id = target and source.budget_plan is not null;

  insert into public.trip_regions (trip_id, region_id, name)
  select target, region_id, name from public.trip_regions
  where trip_id = p_trip_id and deleted_at is null;

  -- Jede Reise hat eigene Orte.
  select coalesce(jsonb_object_agg(p.id, gen_random_uuid()), '{}') into copies
  from public.trip_places tp
  join public.places p on p.id = tp.place_id and p.deleted_at is null
  where tp.trip_id = p_trip_id and tp.deleted_at is null;

  insert into public.places
    (id, name, description, category_id, location, address, country_code, region_id, region, contact,
     price_info, opening_hours, season, verification_status, verified_at, confidence,
     research_summary, researched_at)
  select (copies ->> p.id::text)::uuid, p.name, p.description, p.category_id, p.location,
    p.address, p.country_code, p.region_id, p.region, p.contact, p.price_info, p.opening_hours, p.season,
    p.verification_status, p.verified_at, p.confidence, p.research_summary, p.researched_at
  from public.places p where copies ? p.id::text;

  insert into public.accommodations
    (place_id, kind, amenities, access_notes, max_height_m, max_length_m, max_weight_kg,
     reservation_info, season)
  select (copies ->> a.place_id::text)::uuid, a.kind, a.amenities, a.access_notes,
    a.max_height_m, a.max_length_m, a.max_weight_kg, a.reservation_info, a.season
  from public.accommodations a
  where copies ? a.place_id::text and a.deleted_at is null;

  insert into public.sources
    (place_id, url, publisher, retrieved_at, supported_fields, is_official)
  select (copies ->> s.place_id::text)::uuid, s.url, s.publisher, s.retrieved_at,
    s.supported_fields, s.is_official
  from public.sources s
  where copies ? s.place_id::text and s.deleted_at is null;

  insert into public.trip_places (trip_id, place_id, planning_status, position)
  select target, (copies ->> tp.place_id::text)::uuid,
    case when tp.planning_status = 'visited' then 'planned'::public.planning_status
         else tp.planning_status end,
    tp.position
  from public.trip_places tp
  where tp.trip_id = p_trip_id and tp.deleted_at is null and copies ? tp.place_id::text;

  -- Persönliche Angaben nur die eigenen.
  insert into public.place_user_data (place_id, user_id, note, is_favorite, rating)
  select (copies ->> d.place_id::text)::uuid, d.user_id, d.note, d.is_favorite, d.rating
  from public.place_user_data d
  where copies ? d.place_id::text and d.user_id = auth.uid() and d.deleted_at is null;

  insert into public.trip_days
    (trip_id, date, position, title, notes, start_place_id, end_place_id, overnight_place_id)
  select target, d.date + shift, d.position, d.title, d.notes,
    s.place_id, e.place_id, o.place_id
  from public.trip_days d
  left join public.trip_places s
    on s.trip_id = target and s.place_id = (copies ->> d.start_place_id::text)::uuid
  left join public.trip_places e
    on e.trip_id = target and e.place_id = (copies ->> d.end_place_id::text)::uuid
  left join public.trip_places o
    on o.trip_id = target and o.place_id = (copies ->> d.overnight_place_id::text)::uuid
  where d.trip_id = p_trip_id and d.deleted_at is null;

  update public.trip_places copy
  set trip_day_id = new_day.id
  from public.trip_places old
  join public.trip_days old_day on old_day.id = old.trip_day_id and old_day.deleted_at is null
  join public.trip_days new_day on new_day.trip_id = target and new_day.date = old_day.date + shift
  where copy.trip_id = target and old.trip_id = p_trip_id
    and copy.place_id = (copies ->> old.place_id::text)::uuid and old.deleted_at is null;

  -- Die Packliste gehört zur Vorlage, beginnt aber wieder ungepackt.
  insert into public.checklist_items (trip_id, kind, category, title)
  select target, kind, category, title from public.checklist_items
  where trip_id = p_trip_id and kind = 'packing' and deleted_at is null;

  return target;
end;
$$;

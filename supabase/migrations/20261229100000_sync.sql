-- Abgleich für den Offline-Betrieb (docs/DATA_MODEL.md, ADR 0004).
-- Beide Funktionen laufen mit den Rechten des Aufrufers: RLS und
-- Spaltenrechte gelten wie bei direkten Zugriffen.

create function private.synced_tables()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'profiles', 'trips', 'trip_members', 'trip_regions', 'places', 'trip_days', 'trip_places',
    'place_user_data', 'accommodations', 'sources', 'routes', 'route_stops', 'activities',
    'bookings', 'expenses', 'expense_shares', 'notes', 'journal_entries', 'media'
  ];
$$;

grant execute on function private.synced_tables() to authenticated;

-- Liefert alles Sichtbare seit dem Stand p_since, ohne p_since alles. Der
-- Stand ist die älteste noch laufende Transaktion: So geht nichts verloren,
-- was später abgeschlossen wird. Doppelt gelieferte Zeilen sind unschädlich.
create function public.pull_changes(p_since text default null)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  t text;
  rows jsonb;
  changes jsonb := '{}';
  since xid8 := coalesce(p_since, '0')::xid8;
  -- Vor dem Lesen bestimmt, damit der Stand nie zu neu ist.
  next_cursor text := pg_snapshot_xmin(pg_current_snapshot())::text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  foreach t in array private.synced_tables() loop
    execute format('select jsonb_agg(to_jsonb(r)) from public.%I r where r.change_xid >= $1', t)
      into rows using since;
    if rows is not null then
      changes := changes || jsonb_build_object(t, rows);
    end if;
  end loop;
  return jsonb_build_object(
    'cursor', next_cursor,
    'changes', changes,
    -- Damit das Gerät erkennt, was es nicht mehr sehen darf oder neu laden muss.
    'trip_ids', (select coalesce(jsonb_agg(id), '[]') from public.trips),
    'place_ids', (select coalesce(jsonb_agg(id), '[]') from public.places)
  );
end;
$$;

-- Übernimmt Änderungen, die offline entstanden sind. Jeder Vorgang steht für
-- sich; das Ergebnis nennt je Vorgang:
--   applied   ausgeführt (auch bei erneutem Senden)
--   conflict  auf dem Server steht eine andere Version, nichts geändert
--   not_found nicht vorhanden oder nicht sichtbar
--   rejected  von Rechten oder Prüfregeln abgelehnt
create function public.apply_sync_operations(p_operations jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  op jsonb;
  op_id uuid;
  target text;
  record uuid;
  base integer;
  fields jsonb;
  columns text;
  current_row jsonb;
  outcome jsonb;
  results jsonb := '[]';
  new_version integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(p_operations) is distinct from 'array' or jsonb_array_length(p_operations) > 500 then
    raise exception 'invalid_operations' using errcode = '22023';
  end if;

  for op in select value from jsonb_array_elements(p_operations) loop
    outcome := null;
    begin
      op_id := (op ->> 'id')::uuid;
      -- Schon ausgeführt: dasselbe Ergebnis noch einmal, ohne zweite Änderung.
      select result into outcome from public.sync_operations where id = op_id;
      if outcome is null then
        target := op ->> 'table';
        record := (op ->> 'record_id')::uuid;
        base := (op ->> 'base_version')::integer;
        if target is null or record is null or not target = any (private.synced_tables()) then
          raise exception 'invalid_table' using errcode = '22023';
        end if;
        -- Verwaltungsspalten setzt allein der Server.
        fields := (op -> 'fields')
          - array['id', 'version', 'created_at', 'updated_at', 'updated_by', 'change_xid'];
        if exists (
          select 1 from jsonb_object_keys(fields) k
          where not exists (
            select 1 from pg_catalog.pg_attribute a
            where a.attrelid = format('public.%I', target)::regclass
              and a.attname = k and a.attnum > 0 and not a.attisdropped
          )
        ) then
          raise exception 'unknown_column' using errcode = '42703';
        end if;
        select string_agg(format('%I', k), ', ') into columns from jsonb_object_keys(fields) k;

        if op ->> 'action' = 'insert' then
          fields := fields || jsonb_build_object('id', record);
          columns := concat_ws(', ', 'id', columns);
          execute format(
            'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1)',
            target, columns) using fields;
          outcome := jsonb_build_object('id', op_id, 'status', 'applied', 'version', 1);
        elsif op ->> 'action' = 'update' and columns is not null then
          execute format('select to_jsonb(r) from public.%I r where r.id = $1 for update', target)
            into current_row using record;
          if current_row is null then
            -- Sperren verlangt das Änderungsrecht. Wer nur lesen darf, soll
            -- "abgelehnt" hören und nicht "nicht gefunden".
            execute format('select to_jsonb(r) from public.%I r where r.id = $1', target)
              into current_row using record;
            outcome := jsonb_build_object('id', op_id,
              'status', case when current_row is null then 'not_found' else 'rejected' end);
          elsif base is distinct from (current_row ->> 'version')::integer then
            outcome := jsonb_build_object('id', op_id, 'status', 'conflict', 'server', current_row);
          else
            execute format(
              'update public.%1$I set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where id = $2 returning version',
              target, columns) into new_version using fields, record;
            outcome := case
              when new_version is null then jsonb_build_object('id', op_id, 'status', 'rejected')
              else jsonb_build_object('id', op_id, 'status', 'applied', 'version', new_version)
            end;
          end if;
        else
          raise exception 'invalid_action' using errcode = '22023';
        end if;

        -- Nur Ausgeführtes wird gemerkt: Nach einem Konflikt darf derselbe
        -- Vorgang mit neuer Basisversion wiederkommen.
        if outcome ->> 'status' = 'applied' then
          insert into public.sync_operations (id, table_name, record_id, base_version, result)
          values (op_id, target, record, base, outcome);
        end if;
      end if;
    exception when others then
      outcome := jsonb_build_object('id', op ->> 'id', 'status', 'rejected', 'reason', sqlerrm);
    end;
    results := results || outcome;
  end loop;
  return results;
end;
$$;

revoke execute on function public.pull_changes(text), public.apply_sync_operations(jsonb) from public, anon;
grant execute on function public.pull_changes(text), public.apply_sync_operations(jsonb) to authenticated;

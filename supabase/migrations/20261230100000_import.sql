-- Import eines Reiseplans (ADR 0017): neue Reise und alle Vorgänge in einer
-- Transaktion. Läuft mit den Rechten des Aufrufers.
create function public.import_trip_plan(p_new_trip jsonb, p_operations jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  result jsonb;
  chunk jsonb;
  i integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(p_operations) is distinct from 'array' or jsonb_array_length(p_operations) > 5000 then
    raise exception 'invalid_operations' using errcode = '22023';
  end if;

  if jsonb_typeof(p_new_trip) = 'object' then
    perform public.create_trip(
      p_name => p_new_trip ->> 'name',
      p_id => (p_new_trip ->> 'id')::uuid,
      p_description => p_new_trip ->> 'description',
      p_start_date => (p_new_trip ->> 'start_date')::date,
      p_end_date => (p_new_trip ->> 'end_date')::date,
      p_currency => p_new_trip ->> 'currency',
      p_country_codes => array(select jsonb_array_elements_text(p_new_trip -> 'country_codes'))
    );
  end if;

  -- apply_sync_operations nimmt höchstens 500 Vorgänge je Aufruf.
  for i in 0 .. (jsonb_array_length(p_operations) - 1) / 500 loop
    select coalesce(jsonb_agg(value order by n), '[]') into chunk
      from jsonb_array_elements(p_operations) with ordinality as o(value, n)
      where n > i * 500 and n <= (i + 1) * 500;
    result := public.apply_sync_operations(chunk);
    -- Eine Ausnahme nimmt alles zurück, auch die neue Reise.
    if exists (select 1 from jsonb_array_elements(result) r where r ->> 'status' = 'conflict') then
      raise exception 'import_conflict' using errcode = 'P0001';
    end if;
    if exists (select 1 from jsonb_array_elements(result) r where r ->> 'status' <> 'applied') then
      raise exception 'import_rejected' using errcode = 'P0001';
    end if;
  end loop;
end;
$$;

revoke execute on function public.import_trip_plan(jsonb, jsonb) from public, anon;
grant execute on function public.import_trip_plan(jsonb, jsonb) to authenticated;

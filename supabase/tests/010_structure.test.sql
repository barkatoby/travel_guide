-- Regeln, die für jede Tabelle gelten, auch für künftige.
begin;
select plan(4);

select is_empty($$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
    and c.relname <> 'spatial_ref_sys'
$$, 'RLS ist auf jeder Tabelle aktiv');

select is_empty($$
  select table_name || ':' || privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'anon'
    and table_name in (select tablename from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys')
$$, 'anon hat keine Tabellenrechte');

select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
$$, 'anon kann keine eigene Funktion ausführen');

select is_empty($$
  select c.conrelid::regclass || '.' || c.conname from pg_constraint c
  join pg_namespace n on n.oid = c.connamespace
  where n.nspname = 'public' and c.contype = 'f'
    and not exists (
      select 1 from pg_index i
      where i.indrelid = c.conrelid and i.indpred is null
        and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
    )
    -- Einfache trip_id-Verweise deckt der zusammengesetzte Index ab.
    and not exists (
      select 1 from pg_index i
      where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1] and cardinality(c.conkey) = 1
    )
$$, 'jeder Fremdschlüssel ist indiziert');

select * from finish();
rollback;

-- Privater Speicher für Fotos (Lastenheft 3.9, Abschnitt Sicherheit).
--
-- Wer eine Datei sehen oder hochladen darf, entscheidet die Zeile in
-- public.media: Die Unterabfragen unterliegen deren Policies. Dadurch folgt die
-- Datei immer der Sichtbarkeit ihres Eintrags.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

-- Der Pfad beginnt mit der Reise. So zeigt keine Zeile auf fremde Dateien.
alter table public.media
  add constraint media_path_in_trip check (storage_path like trip_id::text || '/%');

create policy media_read on storage.objects for select to authenticated
  using (
    bucket_id = 'media'
    and exists (select 1 from public.media m where m.storage_path = objects.name)
  );

create policy media_add on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and exists (
      select 1 from public.media m
      where m.storage_path = objects.name
        and m.created_by = (select auth.uid()) and m.deleted_at is null
    )
  );

create policy media_remove on storage.objects for delete to authenticated
  using (
    bucket_id = 'media'
    and exists (
      select 1 from public.media m
      where m.storage_path = objects.name and m.created_by = (select auth.uid())
    )
  );

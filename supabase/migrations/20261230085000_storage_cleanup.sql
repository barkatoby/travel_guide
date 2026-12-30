-- Das Aufräumskript (scripts/cleanup-storage.mjs) vergleicht die Dateien im
-- Speicher mit den Einträgen. Dafür liest der Serverschlüssel nur diese Spalten.
grant select (id, storage_path) on public.media to service_role;

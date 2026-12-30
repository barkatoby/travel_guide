// Findet Fotodateien, zu denen es keinen Eintrag mehr gibt, etwa nachdem ein
// Konto oder eine Reise in Supabase endgültig gelöscht wurde. Ohne --delete
// wird nur gezählt. Braucht SUPABASE_URL und SUPABASE_SECRET_KEY; der Schlüssel
// gehört nicht in eine Datei im Projekt.
import { createClient } from "@supabase/supabase-js";

const PAGE = 1000;
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error("SUPABASE_URL und SUPABASE_SECRET_KEY setzen.");
  process.exit(1);
}
const remove = process.argv.includes("--delete");
const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
const bucket = supabase.storage.from("media");

/** Liest alle Seiten; bei einem Fehler wird nichts gelöscht. */
async function all(read) {
  const found = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from);
    if (error) throw error;
    found.push(...data);
    if (data.length < PAGE) return found;
  }
}

const list = (folder) =>
  all((offset) => bucket.list(folder, { limit: PAGE, offset }));

// Zuerst die Dateien, dann die Einträge: Was dazwischen hochgeladen wird, hat
// seinen Eintrag schon und kann nicht als verwaist gelten.
const files = [];
for (const folder of await list("")) {
  for (const file of await list(folder.name)) {
    files.push(`${folder.name}/${file.name}`);
  }
}
const rows = await all((from) =>
  supabase
    .from("media")
    .select("storage_path")
    .order("id")
    .range(from, from + PAGE - 1),
);
const used = new Set(rows.map((row) => row.storage_path));
const orphans = files.filter((path) => !used.has(path));

console.log(`${files.length} Dateien, davon ${orphans.length} ohne Eintrag.`);
if (!remove) {
  if (orphans.length > 0) console.log("Zum Löschen mit --delete aufrufen.");
} else {
  for (let i = 0; i < orphans.length; i += PAGE) {
    const { error } = await bucket.remove(orphans.slice(i, i + PAGE));
    if (error) throw error;
  }
  console.log(`${orphans.length} Dateien gelöscht.`);
}

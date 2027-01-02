/**
 * PreToolUse-Sperre der Recherche-Agenten (Reiseblog, Lagerfuchs). Sie lesen fremde Webseiten, die sie
 * zu etwas verleiten könnten. Deshalb ist alles verboten, was nicht erlaubt ist:
 * Schlüssel liegen in Dateien wie `.env.local` und unter `/proc` auch als
 * Umgebungsvariablen. Exit-Code 2 lehnt den Aufruf ab.
 */
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";

/** Löst Verknüpfungen auf, auch wenn die Datei noch nicht existiert. */
function real(path) {
  if (existsSync(path)) return realpathSync(path);
  // Eine Verknüpfung ins Leere würde beim Schreiben woanders landen.
  if (lstatSync(path, { throwIfNoEntry: false })) throw new Error("link");
  return join(real(dirname(path)), basename(path));
}

function allowed({ tool_name: tool, tool_input: input, cwd }) {
  const project = process.env.CLAUDE_PROJECT_DIR ?? cwd;
  const shared = process.env.RESEARCH_SHARED_DIR ?? "/mnt/project-files";
  const writable = [
    join(shared, "recherche"),
    join(project, "privat", "recherche"),
  ];
  const readable = [
    ...writable,
    join(project, "docs"),
    join(project, ".claude", "skills"),
  ];
  const inside = (path, folders) => {
    if (typeof path !== "string" || path.startsWith("~")) return false;
    const target = real(resolve(cwd, path));
    return (
      !basename(target).startsWith(".env") &&
      folders
        .map((folder) => real(folder))
        .some((folder) => `${target}${sep}`.startsWith(`${folder}${sep}`))
    );
  };

  switch (tool) {
    case "Read":
      return inside(input.file_path, readable);
    case "Write":
      return inside(input.file_path, writable);
    case "Grep":
      // Ohne Pfad würde das ganze Projekt durchsucht.
      return inside(input.path, readable);
    case "Glob":
      // Das Muster darf nicht aus dem Ordner herausführen. Klammern und
      // Rückstriche könnten `/` oder `..` verstecken, `{,x}/etc` etwa.
      return (
        /^[\p{L}\p{N} _.*?/-]+$/u.test(input.pattern) &&
        !/^\/|\.\./.test(input.pattern) &&
        inside(input.path, readable)
      );
    default:
      return false;
  }
}

let ok = false;
try {
  ok = allowed(JSON.parse(readFileSync(0, "utf8")));
} catch {
  ok = false;
}
if (!ok) {
  process.stderr.write(
    "Gesperrt. Lesen nur in docs/, .claude/skills/ und den Recherche-Ordnern, " +
      "Schreiben nur in den Recherche-Ordnern. Grep und Glob brauchen `path`.\n",
  );
  process.exit(2);
}

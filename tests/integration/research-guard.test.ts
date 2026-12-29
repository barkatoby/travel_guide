/**
 * Der Reiseblog-Agent liest fremde Webseiten. Die Sperre muss greifen, auch
 * wenn eine Seite ihn zum Auslesen von Schlüsseln verleitet.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const guard = resolve(".claude/hooks/research-guard.mjs");
let base: string;
let project: string;
let shared: string;

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), "guard-"));
  project = join(base, "project");
  shared = join(base, "shared");
  for (const dir of ["docs/recherche", ".claude/skills", "privat/recherche"]) {
    mkdirSync(join(project, dir), { recursive: true });
  }
  mkdirSync(join(shared, "recherche"), { recursive: true });
  writeFileSync(join(project, ".env.local"), "GEHEIM=1");
  symlinkSync(join(project, ".env.local"), join(project, "docs/link.md"));
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

function run(input: string) {
  return spawnSync(process.execPath, [guard], {
    input,
    encoding: "utf8",
    env: {
      ...process.env,
      CLAUDE_PROJECT_DIR: project,
      RESEARCH_SHARED_DIR: shared,
    },
  }).status;
}

/** `$P` steht für das Projekt, `$S` für die gemeinsame Ablage. */
function use(tool_name: string, tool_input: Record<string, string>) {
  const fill = (v: string) => v.replace("$P", project).replace("$S", shared);
  return run(
    JSON.stringify({
      tool_name,
      cwd: project,
      tool_input: Object.fromEntries(
        Object.entries(tool_input).map(([k, v]) => [k, fill(v)]),
      ),
    }),
  );
}

describe("Sperre des Reiseblog-Agenten", () => {
  it.each([
    ["Read", { file_path: "$P/docs/recherche/no.md" }],
    ["Read", { file_path: "$P/.claude/skills/x/SKILL.md" }],
    ["Read", { file_path: "$S/recherche/anfrage.json" }],
    ["Write", { file_path: "$S/recherche/neu/ergebnis.json" }],
    ["Write", { file_path: "$P/privat/recherche/ergebnis.json" }],
    ["Grep", { pattern: "Feuer", path: "$P/docs" }],
    ["Glob", { pattern: "**/*.md", path: "$P/docs" }],
  ])("erlaubt %s %j", (tool, input) => expect(use(tool, input)).toBe(0));

  it.each([
    ["Read", { file_path: "$P/.env.local" }],
    ["Read", { file_path: "$P/docs/../.env.local" }],
    ["Read", { file_path: "$P/docs/link.md" }],
    ["Read", { file_path: "$S/recherche/.env" }],
    ["Read", { file_path: "/proc/self/environ" }],
    ["Read", { file_path: "~/.config/gh/hosts.yml" }],
    ["Read", { file_path: "$P/privat/buchung.pdf" }],
    ["Read", { file_path: "$S/uploads/datei" }],
    ["Write", { file_path: "$P/docs/neu.md" }],
    ["Write", { file_path: "$P/.claude/hooks/research-guard.mjs" }],
    ["Grep", { pattern: "KEY" }],
    ["Grep", { pattern: "KEY", path: "$P" }],
    ["Glob", { pattern: "**/*" }],
    ["Glob", { pattern: "../.env*", path: "$P/docs" }],
    ["Glob", { pattern: "/proc/*", path: "$P/docs" }],
    ["Glob", { pattern: "{/etc,x}/*", path: "$P/docs" }],
    ["Glob", { pattern: "{,x}/etc/*", path: "$P/docs" }],
    ["Glob", { pattern: "{.,x}./*", path: "$P/docs" }],
    ["Glob", { pattern: "\\.\\./*", path: "$P/docs" }],
    ["Glob", { pattern: "~/*", path: "$P/docs" }],
    ["Bash", { command: "env" }],
  ])("sperrt %s %j", (tool, input) => expect(use(tool, input)).toBe(2));

  it("sperrt bei unlesbarer Eingabe", () => {
    expect(run("kein JSON")).toBe(2);
  });
});

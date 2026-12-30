/** Prüft eine Reiseplan-Datei mit demselben Schema wie der Server. */
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const [file] = process.argv.slice(2);
if (!file) {
  console.error("Aufruf: npm run plan:check -- <datei.json>");
  process.exit(2);
}
const { outputFiles } = await build({
  entryPoints: [
    new URL("../src/domain/plan-file.ts", import.meta.url).pathname,
  ],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { parsePlanFile } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);
try {
  const plan = parsePlanFile(readFileSync(file, "utf8"));
  console.log(
    `In Ordnung: ${plan.days.length} Tage, ${plan.places.length} Orte.`,
  );
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

/**
 * Misst die Freistehplätze einer Recherche-Datei nach: Gebäude (Geoapify), Wege
 * (Valhalla), in Norwegen auch Neigung, Gelände und Wasser (Kartverket).
 * Läuft getrennt vom Agenten, der fremde Seiten liest und keine Shell hat.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const [file] = process.argv.slice(2);
if (!file) {
  console.error("Aufruf: npm run spots:measure -- <datei.json>");
  process.exit(2);
}
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./spot-measure"; export { parseResearchFile } from "./research-file";',
    resolveDir: new URL("../src/domain", import.meta.url).pathname,
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const m = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);

const key = process.env.GEOAPIFY_API_KEY;
const ROADS = { motorway: "Autobahn", trunk: "Fernstraße" };
const pause = () => new Promise((done) => setTimeout(done, 1100));

async function json(url, init) {
  const response = await fetch(url, {
    ...init,
    headers: { "User-Agent": "travel-guide-research", ...init?.headers },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Ein ausgefallener Dienst lässt nur seine Werte offen. */
async function attempt(name, task, problems) {
  try {
    return await task();
  } catch (error) {
    // Nie die Adresse ausgeben, sie kann den Schlüssel enthalten.
    problems.push(`${name}: ${error.message.replace(/https?:\S+/g, "")}`);
    return undefined;
  }
}

async function building({ lat, lng }) {
  if (!key) throw new Error("GEOAPIFY_API_KEY fehlt");
  const at = `${lng},${lat}`;
  const { features } = await json(
    `https://api.geoapify.com/v2/places?categories=building&filter=circle:${at},500&bias=proximity:${at}&limit=1&apiKey=${key}`,
  );
  return features[0]?.properties.distance ?? null;
}

async function road({ lat, lng }, filter) {
  await pause();
  const [result] = await json("https://valhalla1.openstreetmap.de/locate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      costing: "auto",
      verbose: true,
      locations: [
        { lat, lon: lng, search_cutoff: 2000, search_filter: filter },
      ],
    }),
  });
  return result?.edges?.[0] ?? null;
}

async function way(at) {
  const edge = await road(at, {});
  if (!edge) return null;
  const { classification, use, surface } = edge.edge.classification
    ? { ...edge.edge, ...edge.edge.classification }
    : edge.edge;
  return {
    distanceM: edge.distance,
    type: use === "track" ? "Feldweg" : (ROADS[classification] ?? "Straße"),
    surface: String(surface).startsWith("paved") ? "Asphalt" : "unbefestigt",
  };
}

async function heights(points) {
  const list = JSON.stringify(points.map((p) => [p.lng, p.lat]));
  const { punkter } = await json(
    `https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter=${encodeURIComponent(list)}`,
  );
  if (punkter.length !== points.length) throw new Error("unvollständig");
  return punkter;
}

async function terrain(at) {
  const grid = await heights(m.gridPoints(at));
  const land = grid.map((p) =>
    m.nearestWaterM([{ radiusM: 0, terrain: p.terreng }]) === 0 ? null : p.z,
  );
  const ring = m.ringPoints(at);
  const samples = await heights(ring.map((p) => p.at));
  return {
    terrain: grid[(grid.length - 1) / 2].terreng ?? null,
    // Ohne flache Landfläche bleibt die Neigung offen.
    slopeDeg: m.flattestSlopeDeg(land) ?? undefined,
    waterM: m.nearestWaterM(
      samples.map((p, i) => ({
        radiusM: ring[i].radiusM,
        terrain: p.terreng,
      })),
    ),
  };
}

const text = readFileSync(file, "utf8");
const { invalid } = m.parseResearchFile(text);
if (invalid.length) {
  console.error(`Ungültige Einträge: ${invalid.map((i) => i.name).join(", ")}`);
  process.exit(1);
}
const data = JSON.parse(text);
const today = new Date().toISOString().slice(0, 10);
const kept = [];
for (const place of data.places) {
  if (!place.wild_spot || !place.location) {
    kept.push(place);
    continue;
  }
  const at = { lat: place.location.lat, lng: place.location.lon };
  const problems = [];
  const result = {
    buildingM: await attempt("Gebäude", () => building(at), problems),
    way: await attempt("Weg", () => way(at), problems),
    mainRoadM: await attempt(
      "Straße",
      async () =>
        (await road(at, { min_road_class: "tertiary" }))?.distance ?? null,
      problems,
    ),
    // Höhendaten gibt es bisher nur für Norwegen.
    ...(place.country_code === "NO"
      ? await attempt("Kartverket", () => terrain(at), problems)
      : {}),
  };
  for (const problem of problems) console.warn(`${place.name}, ${problem}`);
  if (result.slopeDeg > 8) {
    console.log(
      `Entfernt: ${place.name}, Neigung ${Math.round(result.slopeDeg)}°`,
    );
    continue;
  }
  const line = m.measuredLine(result, today);
  const summary = m.withMeasurement(place.summary, line);
  if (!summary) console.warn(`${place.name}: kein Platz für die Messzeile.`);
  console.log(`${place.name}: ${line}`);
  kept.push({ ...place, summary: summary ?? place.summary });
}
const target = file.replace(/(-gemessen)?\.json$/, "-gemessen.json");
writeFileSync(target, JSON.stringify({ ...data, places: kept }, null, 2));
console.log(`${kept.length} von ${data.places.length} Orten: ${target}`);

/**
 * Schutz-Header für alle Antworten (next.config.ts). Die Sitzung liegt im
 * Browserspeicher: Die Content-Security-Policy begrenzt, was eingeschleuster
 * Code laden und wohin er Daten schicken könnte.
 *
 * `'unsafe-inline'` bleibt, weil die vorgerenderten Seiten Inline-Skripte von
 * Next.js tragen und ein Nonce jedes Rendern auf den Server zwänge.
 */

/** Dienste, die der Browser direkt anspricht (Karte, Wetter, Regenradar). */
const SERVICES = [
  "https://tiles.openfreemap.org",
  "https://api.open-meteo.com",
  "https://api.rainviewer.com",
  "https://tilecache.rainviewer.com",
  // Fotos der Sehenswürdigkeiten.
  "https://www.wikidata.org",
  "https://commons.wikimedia.org",
  "https://upload.wikimedia.org",
];

/** Kartenquelle der Offline-Karten, nur dieser eine Speicherbereich. */
const MAP_ARCHIVE =
  "https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/";

interface Options {
  supabaseUrl?: string;
  mapStyleUrl?: string;
  mapArchiveUrl?: string;
  dev?: boolean;
}

export function securityHeaders({
  supabaseUrl,
  mapStyleUrl,
  mapArchiveUrl,
  dev,
}: Options) {
  const archive = mapArchiveUrl ? new URL(mapArchiveUrl).origin : MAP_ARCHIVE;
  const origins = (...urls: (string | undefined)[]) =>
    urls
      .filter((u) => u !== undefined && u !== "")
      .map((u) => new URL(u!).origin);
  const external = [
    ...new Set([...origins(supabaseUrl), ...SERVICES, ...origins(mapStyleUrl)]),
  ].join(" ");

  const policy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self' ${external} ${archive}`,
    `img-src 'self' data: blob: ${external}`,
    "font-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(self), payment=()",
    },
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
  ];
}

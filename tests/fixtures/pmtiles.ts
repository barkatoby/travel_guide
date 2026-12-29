/**
 * Baut eine kleine PMTiles-Datei (Version 3) für Tests, damit weder
 * Kartendaten im Repository liegen noch Tests einen fremden Dienst aufrufen.
 */

export interface FixtureEntry {
  tileId: number;
  /** So viele aufeinanderfolgende Kachelnummern zeigen auf denselben Inhalt. */
  runLength?: number;
  data: Uint8Array;
}

function varint(value: number, into: number[]) {
  let rest = value;
  while (rest >= 0x80) {
    into.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  into.push(rest);
}

export function buildPmtiles(entries: FixtureEntry[], maxZoom = 14) {
  const sorted = [...entries].sort((a, b) => a.tileId - b.tileId);
  const directory: number[] = [];
  varint(sorted.length, directory);
  sorted.forEach((e, i) =>
    varint(e.tileId - (i ? sorted[i - 1].tileId : 0), directory),
  );
  sorted.forEach((e) => varint(e.runLength ?? 1, directory));
  sorted.forEach((e) => varint(e.data.length, directory));
  let offset = 0;
  for (const e of sorted) {
    varint(offset + 1, directory);
    offset += e.data.length;
  }

  const rootOffset = 127;
  const metadataOffset = rootOffset + directory.length;
  const dataOffset = metadataOffset + 2;
  const file = new Uint8Array(dataOffset + offset);
  const view = new DataView(file.buffer);
  file.set(new TextEncoder().encode("PMTiles"));
  view.setUint8(7, 3);
  const u64 = (at: number, value: number) =>
    view.setBigUint64(at, BigInt(value), true);
  u64(8, rootOffset);
  u64(16, directory.length);
  u64(24, metadataOffset);
  u64(32, 2);
  u64(40, dataOffset);
  u64(48, 0);
  u64(56, dataOffset);
  u64(64, offset);
  view.setUint8(97, 1); // Verzeichnis unkomprimiert
  view.setUint8(98, 1); // Kacheln unkomprimiert
  view.setUint8(99, 1); // Vektorkacheln
  view.setUint8(100, 0);
  view.setUint8(101, maxZoom);
  file.set(directory, rootOffset);
  file.set(new TextEncoder().encode("{}"), metadataOffset);
  let at = dataOffset;
  for (const e of sorted) {
    file.set(e.data, at);
    at += e.data.length;
  }
  return file;
}

/** Antwortet wie ein Speicher mit Bereichsabfragen. */
export function rangeResponse(file: Uint8Array, range: string | null) {
  const match = range?.match(/bytes=(\d+)-(\d+)/);
  if (!match) return new Response(file.slice(), { status: 200 });
  const start = Number(match[1]);
  const end = Math.min(Number(match[2]) + 1, file.length);
  return new Response(file.slice(start, end), {
    status: 206,
    headers: {
      ETag: '"fixture"',
      "Content-Range": `bytes ${start}-${end - 1}/${file.length}`,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "ETag, Content-Range",
    },
  });
}

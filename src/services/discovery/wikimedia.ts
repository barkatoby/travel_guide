/** Freie Fotos von Wikimedia, direkt aus dem Browser und ohne Schlüssel. */
import type { Coordinates } from "@/domain/places";

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const NEARBY_M = 300;
const NEARBY_COUNT = 3;

export interface SightPhoto {
  url: string;
  /** Seite mit Urheber und Lizenz. */
  page: string;
  author: string;
  license: string;
  /** In der Nähe aufgenommen, nicht dem Ort zugeordnet. */
  nearby: boolean;
}

interface Page {
  imageinfo?: {
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    extmetadata?: Record<string, { value?: string } | undefined>;
  }[];
}

async function get<T>(
  base: string,
  params: Record<string, string>,
  fetcher: typeof fetch,
): Promise<T> {
  const query = new URLSearchParams({
    ...params,
    format: "json",
    formatversion: "2",
    origin: "*",
  });
  const response = await fetcher(`${base}?${query}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Wikimedia ist nicht erreichbar.");
  return (await response.json()) as T;
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
};

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity])
    .trim()
    .slice(0, 80);

async function images(
  params: Record<string, string>,
  nearby: boolean,
  fetcher: typeof fetch,
): Promise<SightPhoto[]> {
  const data = await get<{ query?: { pages?: Page[] } }>(
    COMMONS,
    {
      action: "query",
      prop: "imageinfo",
      iiprop: "url|mime|extmetadata",
      iiurlwidth: "500",
      iiextmetadatafilter: "Artist|LicenseShortName",
      ...params,
    },
    fetcher,
  );
  return (data.query?.pages ?? []).flatMap((page) => {
    const info = page.imageinfo?.[0];
    if (
      !info?.thumburl?.startsWith("https://upload.wikimedia.org/") ||
      !info.descriptionurl?.startsWith("https://commons.wikimedia.org/") ||
      !info.mime?.startsWith("image/")
    ) {
      return [];
    }
    return [
      {
        url: info.thumburl,
        page: info.descriptionurl,
        author: plain(info.extmetadata?.Artist?.value ?? ""),
        license: plain(info.extmetadata?.LicenseShortName?.value ?? ""),
        nearby,
      },
    ];
  });
}

/** Hauptbild des Wikidata-Eintrags, sonst Aufnahmen aus der Umgebung. */
export async function sightPhotos(
  wikidata: string | null,
  at: Coordinates | null,
  fetcher: typeof fetch = fetch,
): Promise<SightPhoto[]> {
  if (wikidata) {
    const data = await get<{
      claims?: { P18?: { mainsnak?: { datavalue?: { value?: string } } }[] };
    }>(
      WIKIDATA,
      { action: "wbgetclaims", entity: wikidata, property: "P18" },
      fetcher,
    );
    const file = data.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (file) {
      const own = await images({ titles: `File:${file}` }, false, fetcher);
      if (own.length) return own;
    }
  }
  if (!at) return [];
  return images(
    {
      generator: "geosearch",
      ggscoord: `${at.lat}|${at.lng}`,
      ggsradius: String(NEARBY_M),
      ggsnamespace: "6",
      ggslimit: String(NEARBY_COUNT),
    },
    true,
    fetcher,
  );
}

export function wikipediaUrl(entry: string | null): string | null {
  const match = entry?.match(/^([a-z-]{2,12}):(.+)$/);
  if (!match) return null;
  const title = encodeURIComponent(match[2].replaceAll(" ", "_"));
  return `https://${match[1]}.wikipedia.org/wiki/${title}`;
}

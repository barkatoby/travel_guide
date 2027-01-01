import { describe, expect, it, vi } from "vitest";
import { sightPhotos, wikipediaUrl } from "./wikimedia";

const at = { lat: 60, lng: 6 };

const page = (title: string, artist = '<a href="x">Ada &amp; Bo</a>') => ({
  title,
  imageinfo: [
    {
      thumburl: `https://upload.wikimedia.org/thumb/${title}.jpg`,
      descriptionurl: `https://commons.wikimedia.org/wiki/${title}`,
      mime: "image/jpeg",
      extmetadata: {
        Artist: { value: artist },
        LicenseShortName: { value: "CC BY-SA 4.0" },
      },
    },
  ],
});

function wikimedia(p18: string | null, pages: unknown[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.host === "www.wikidata.org") {
      return Response.json({
        claims: p18
          ? { P18: [{ mainsnak: { datavalue: { value: p18 } } }] }
          : {},
      });
    }
    return Response.json({ query: { pages } });
  });
}

describe("sightPhotos", () => {
  it("nimmt zuerst das Bild des Eintrags", async () => {
    const fetcher = wikimedia("Fall.jpg", [page("File:Fall.jpg")]);
    const photos = await sightPhotos("Q1", at, fetcher);
    expect(photos).toEqual([
      {
        url: "https://upload.wikimedia.org/thumb/File:Fall.jpg.jpg",
        page: "https://commons.wikimedia.org/wiki/File:Fall.jpg",
        author: "Ada & Bo",
        license: "CC BY-SA 4.0",
        nearby: false,
      },
    ]);
    expect(String(fetcher.mock.calls[1][0])).toContain(
      "titles=File%3AFall.jpg",
    );
  });

  it("kennzeichnet Bilder aus der Umgebung", async () => {
    const fetcher = wikimedia(null, [page("File:A.jpg"), page("File:B.jpg")]);
    const photos = await sightPhotos("Q1", at, fetcher);
    expect(photos.map((p) => p.nearby)).toEqual([true, true]);
  });

  it("sucht ohne Eintrag gleich in der Umgebung", async () => {
    const fetcher = wikimedia("Fall.jpg", [page("File:A.jpg")]);
    await sightPhotos(null, at, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("übernimmt nur Bilder von Wikimedia", async () => {
    const foreign = page("File:C.jpg");
    foreign.imageinfo[0].thumburl = "https://example.org/c.jpg";
    const fetcher = wikimedia(null, [foreign]);
    expect(await sightPhotos(null, at, fetcher)).toEqual([]);
  });

  it("meldet einen Ausfall", async () => {
    const fetcher = vi.fn(async () => new Response("", { status: 429 }));
    await expect(sightPhotos(null, at, fetcher)).rejects.toThrow();
  });
});

describe("wikipediaUrl", () => {
  it("baut die Adresse aus Sprache und Titel", () => {
    expect(wikipediaUrl("no:Låtefossen")).toBe(
      "https://no.wikipedia.org/wiki/L%C3%A5tefossen",
    );
    expect(wikipediaUrl(null)).toBeNull();
  });
});

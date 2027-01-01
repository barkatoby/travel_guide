import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers";

const headers = (options = {}) =>
  Object.fromEntries(
    securityHeaders({
      supabaseUrl: "https://abc.supabase.co",
      ...options,
    }).map((h) => [h.key, h.value]),
  );

const directive = (name: string, options = {}) =>
  headers(options)
    ["Content-Security-Policy"].split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

describe("Schutz-Header", () => {
  it("lässt Verbindungen nur zu den Diensten der App zu", () => {
    expect(directive("connect-src")).toEqual([
      "'self'",
      "https://abc.supabase.co",
      "https://tiles.openfreemap.org",
      "https://api.open-meteo.com",
      "https://api.rainviewer.com",
      "https://tilecache.rainviewer.com",
      "https://www.wikidata.org",
      "https://commons.wikimedia.org",
      "https://upload.wikimedia.org",
      "https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/",
    ]);
  });

  it("nimmt einen eigenen Kartenstil auf", () => {
    expect(
      directive("connect-src", {
        mapStyleUrl: "https://karten.example/stil.json",
      }),
    ).toContain("https://karten.example");
  });

  it("nimmt eine eigene Kartenquelle statt der voreingestellten", () => {
    const sources = directive("connect-src", {
      mapArchiveUrl: "https://karten.example/welt.pmtiles",
    });
    expect(sources).toContain("https://karten.example");
    expect(sources!.join(" ")).not.toContain("source.coop");
  });

  it("verbietet Einbetten, Plugins und fremde Skripte", () => {
    expect(directive("frame-ancestors")).toEqual(["'none'"]);
    expect(directive("object-src")).toEqual(["'none'"]);
    expect(directive("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(headers()["X-Frame-Options"]).toBe("DENY");
    expect(headers()["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("erlaubt eval nur in der Entwicklung", () => {
    expect(directive("script-src", { dev: true })).toContain("'unsafe-eval'");
  });
});

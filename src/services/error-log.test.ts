import { beforeEach, describe, expect, it, vi } from "vitest";
import { readErrorLog, recordError } from "./error-log";

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  vi.stubGlobal("location", { pathname: "/karte" });
});

describe("recordError", () => {
  it("hält die neuesten 50 fest und entfernt Anfragen und Anker", () => {
    for (let i = 0; i < 60; i++) recordError(new Error(`Fehler ${i}`));
    recordError("siehe https://example.com/einladung?x=1#geheim jetzt");
    const log = readErrorLog();
    expect(log).toHaveLength(50);
    expect(log[0]).toMatchObject({
      page: "/karte",
      message: "siehe https://example.com/einladung jetzt",
    });
    expect(log[1].message).toBe("Fehler 59");
  });
});

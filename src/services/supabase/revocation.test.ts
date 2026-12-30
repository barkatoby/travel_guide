import { beforeEach, describe, expect, it, vi } from "vitest";
import { isRevoked, watchRevocation } from "./revocation";

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

const TOKEN = "https://x.supabase.co/auth/v1/token?grant_type=refresh_token";
const answer = (url: string, status: number, body: unknown) =>
  watchRevocation(async () => new Response(JSON.stringify(body), { status }))(
    url,
  );

describe("watchRevocation", () => {
  it.each([
    "refresh_token_not_found",
    "session_not_found",
    "user_not_found",
    "user_banned",
  ])("merkt sich %s", async (code) => {
    const response = await answer(TOKEN, 400, { code });
    expect(isRevoked()).toBe(true);
    // Die Anmeldebibliothek liest die Antwort selbst noch.
    expect(await response.json()).toEqual({ code });
  });

  it("liest auch das ältere Antwortformat", async () => {
    await answer(TOKEN, 400, { code: 400, error_code: "session_not_found" });
    expect(isRevoked()).toBe(true);
  });

  it.each([
    [429, { code: "over_request_rate_limit" }],
    [540, { message: "Project paused" }],
    [401, "kein Objekt"],
  ])("hält Status %i nicht für eine Abmeldung", async (status, body) => {
    await answer(TOKEN, status, body);
    expect(isRevoked()).toBe(false);
  });

  it("achtet nur auf den Anmeldedienst", async () => {
    await answer("https://x.supabase.co/rest/v1/trips", 404, {
      code: "user_not_found",
    });
    expect(isRevoked()).toBe(false);
  });

  it("zählt eine abgelehnte Anmeldung nicht", async () => {
    await answer(
      "https://x.supabase.co/auth/v1/token?grant_type=password",
      400,
      {
        code: "user_banned",
      },
    );
    expect(isRevoked()).toBe(false);
  });

  it("vergisst es, sobald wieder eine Sitzung ausgestellt wird", async () => {
    await answer(TOKEN, 400, { code: "refresh_token_not_found" });
    await answer(TOKEN, 200, { access_token: "neu" });
    expect(isRevoked()).toBe(false);
  });
});

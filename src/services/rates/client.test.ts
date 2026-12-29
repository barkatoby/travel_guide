import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequestError } from "../routing/client";
import { getRate } from "./client";

const call = vi.fn();
vi.mock("../routing/client", async (original) => ({
  ...(await original<typeof import("../routing/client")>()),
  call: (...args: unknown[]) => call(...args),
}));
vi.mock("../supabase/client", () => ({ supabase: vi.fn() }));

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  call.mockReset();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
});

const offline = () => new RequestError(0, "offline");

describe("getRate", () => {
  it("nimmt ohne Netz den zuletzt geladenen Kurs", async () => {
    call.mockResolvedValueOnce({ rate: 0.1, date: "2027-01-08" });
    expect(await getRate("NOK", "2027-01-08")).toBe(0.1);
    call.mockRejectedValue(offline());
    expect(await getRate("NOK", "2027-02-01")).toBe(0.1);
  });

  it("überschreibt den neuesten Kurs nicht mit einem älteren", async () => {
    call.mockResolvedValueOnce({ rate: 0.1, date: "2027-01-08" });
    await getRate("NOK");
    call.mockResolvedValueOnce({ rate: 0.2, date: "2026-06-01" });
    await getRate("NOK", "2026-06-01");
    call.mockRejectedValue(offline());
    expect(await getRate("NOK")).toBe(0.1);
  });

  it("kennt ohne Netz und Speicher keinen Kurs", async () => {
    call.mockRejectedValue(offline());
    expect(await getRate("NOK")).toBeNull();
  });

  it("fällt nicht zurück, wenn es keinen Kurs gibt", async () => {
    store.set("rate:HRK", JSON.stringify({ rate: 0.13, date: "2022-12-30" }));
    call.mockRejectedValue(new RequestError(404, "kein Kurs"));
    expect(await getRate("HRK")).toBeNull();
  });

  it("fragt für Euro nicht nach", async () => {
    expect(await getRate("EUR")).toBe(1);
    expect(call).not.toHaveBeenCalled();
  });
});

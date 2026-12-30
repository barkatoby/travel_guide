import { beforeEach, describe, expect, it, vi } from "vitest";
import { revokedUser } from "./auth";

beforeEach(() => {
  const stored: Record<string, string> = {};
  const methods = {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => {
      stored[key] = value;
    },
    removeItem: (key: string) => {
      delete stored[key];
    },
  };
  // Object.keys(localStorage) muss die Schlüssel liefern.
  vi.stubGlobal(
    "localStorage",
    new Proxy(stored, {
      get: (target, key: string) =>
        methods[key as keyof typeof methods] ?? target[key],
    }),
  );
});

const remember = () =>
  localStorage.setItem("last-user", JSON.stringify({ id: "u1", email: "" }));

describe("revokedUser", () => {
  it("nennt das Konto, dessen Sitzung der Server beendet hat", () => {
    remember();
    localStorage.setItem("session-revoked", "1");
    expect(revokedUser()).toBe("u1");
  });

  it("schweigt, solange eine Sitzung gespeichert ist", () => {
    remember();
    localStorage.setItem("session-revoked", "1");
    localStorage.setItem("sb-x-auth-token", "{}");
    expect(revokedUser()).toBeNull();
  });

  it("schweigt, wenn die Sitzung aus anderem Grund fehlt", () => {
    remember();
    expect(revokedUser()).toBeNull();
  });
});

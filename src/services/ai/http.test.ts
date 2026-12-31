import { beforeEach, describe, expect, it, vi } from "vitest";
import { signedInUser } from "../routing/api";
import { handleMcp, resourceMetadata } from "./http";
import { oauthClientId } from "./token";

const getUser = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser } }),
}));

const jwt = (claims: object) =>
  `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
const app = jwt({ sub: "u" });
const connected = jwt({ sub: "u", client_id: "c" });

const request = (token?: string) =>
  new Request("https://app.test/api/mcp", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: "{}",
  });

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  getUser.mockResolvedValue({ data: { user: { id: "u" } }, error: null });
});

describe("Anmeldung am Connector", () => {
  it("erkennt Tokens verbundener Apps", () => {
    expect(oauthClientId(connected)).toBe("c");
    expect(oauthClientId(app)).toBeNull();
    expect(oauthClientId("kaputt")).toBeNull();
  });

  it("verlangt ein solches Token und nennt, wo es das gibt", async () => {
    for (const token of [undefined, app]) {
      const response = await handleMcp(request(token));
      expect(response.status).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toBe(
        'Bearer resource_metadata="https://app.test/.well-known/oauth-protected-resource/api/mcp"',
      );
    }
    getUser.mockResolvedValue({ data: { user: null }, error: new Error() });
    expect((await handleMcp(request(connected))).status).toBe(401);
  });

  it("beschreibt die Anmeldung", async () => {
    const body = await resourceMetadata(
      new Request("https://app.test/.well-known/oauth-protected-resource"),
    ).json();
    expect(body.resource).toBe("https://app.test/api/mcp");
    expect(body.authorization_servers).toEqual(["https://db.test/auth/v1"]);
  });

  it("lässt verbundene Apps nicht an die übrigen Endpunkte", async () => {
    expect(await signedInUser(request(connected))).toBeNull();
    expect(await signedInUser(request(app))).toBe("u");
  });
});

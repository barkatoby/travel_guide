import { describe, expect, it } from "vitest";
import { isAllowedRedirect } from "./oauth";

describe("isAllowedRedirect", () => {
  it.each([
    "https://claude.ai/api/mcp/auth_callback",
    "https://claude.com/api/mcp/auth_callback?code=a&state=b",
  ])("erlaubt %s", (uri) => expect(isAllowedRedirect(uri)).toBe(true));

  it.each([
    "http://claude.ai/api/mcp/auth_callback",
    "https://claude.ai.example.org/api/mcp/auth_callback",
    "https://claude.ai@example.org/api/mcp/auth_callback",
    "https://example.org/?u=https://claude.ai/api/mcp/auth_callback",
    "https://claude.ai/anderes",
    "http://localhost:3000/callback",
    "kein Link",
  ])("lehnt %s ab", (uri) => expect(isAllowedRedirect(uri)).toBe(false));
});

/**
 * Claude verbinden wie in echt: anmelden, zustimmen, mit dem erhaltenen Token
 * lesen und vorschlagen, in der App übernehmen, trennen. Braucht den
 * OAuth-Server der lokalen Datenbank (supabase/config.jsonc).
 */
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  localApi,
  signIn,
  useBlankMap,
} from "./helpers";

const CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const example = JSON.parse(
  readFileSync("tests/fixtures/plan-example.json", "utf8"),
);

const tool = async (
  request: APIRequestContext,
  token: string,
  name: string,
  args: object,
) => {
  const response = await request.post("/api/mcp", {
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json, text/event-stream",
    },
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    },
  });
  expect(response.status()).toBe(200);
  const body = await response.text();
  const { result } = JSON.parse(/^data: (.*)$/m.exec(body)?.[1] ?? body);
  return { error: !!result.isError, text: result.content[0].text as string };
};

test("Claude verbinden, Vorschlag übernehmen, trennen", async ({
  page,
  request,
}) => {
  const api = localApi();
  await useBlankMap(page);
  await page.route("https://claude.ai/**", (route) =>
    route.fulfill({ contentType: "text/plain", body: "zurück" }),
  );

  // Ohne Token nennt der Endpunkt, wo man sich anmeldet.
  const refused = await request.post("/api/mcp", { data: {} });
  expect(refused.status()).toBe(401);
  const metadata = /resource_metadata="([^"]+)"/.exec(
    refused.headers()["www-authenticate"],
  )![1];
  const resource = await (await request.get(metadata)).json();
  const issuer = resource.authorization_servers[0];
  expect(issuer).toBe(`${api.url}/auth/v1`);

  // Claude meldet sich als Client an und schickt den Benutzer zur Zustimmung.
  const client = await (
    await request.post(`${issuer}/oauth/clients/register`, {
      data: {
        client_name: "Claude",
        redirect_uris: [CALLBACK],
        token_endpoint_auth_method: "none",
      },
    })
  ).json();
  const verifier = randomBytes(32).toString("base64url");
  const authorize = new URL(`${issuer}/oauth/authorize`);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: CALLBACK,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "s",
    scope: "email",
  }).toString();
  const email = await createAccount("Kim");
  await page.goto(authorize.toString());
  await signIn(page, email);
  await expect(page.getByText("möchte auf deine Reisen")).toBeVisible();
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Zugriff erlauben" }).click();
  await page.waitForURL(/claude\.ai/);
  const code = new URL(page.url()).searchParams.get("code")!;
  const tokens = await (
    await request.post(`${issuer}/oauth/token`, {
      form: {
        grant_type: "authorization_code",
        code,
        client_id: client.client_id,
        redirect_uri: CALLBACK,
        code_verifier: verifier,
      },
    })
  ).json();
  const token = tokens.access_token as string;

  // Vorschlag für eine neue Reise.
  const proposed = await tool(request, token, "propose_plan", {
    startDate: "2031-05-01",
    summary: "Zwei Tage zum Ausprobieren.",
    plan: example,
  });
  expect(proposed.error, proposed.text).toBe(false);
  expect((await tool(request, token, "list_trips", {})).text).toBe("[]");

  await page.goto("/");
  await expect(page.getByText("Zwei Tage zum Ausprobieren.")).toBeVisible();
  await page.getByRole("button", { name: "Ansehen" }).click();
  await expect(
    page.getByLabel("Ort: Beispielplatz am See", { exact: true }),
  ).toBeChecked();
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByText("Erste Etappe")).toBeVisible();
  await expect(page.getByText("Vorschläge von Claude")).toBeHidden();

  // Claude liest den Stand und schlägt eine Änderung vor.
  const [trip] = JSON.parse(
    (await tool(request, token, "list_trips", {})).text,
  );
  const read = await tool(request, token, "get_trip", { tripId: trip.tripId });
  const { plan, startDate } = JSON.parse(read.text);
  const same = await tool(request, token, "propose_plan", {
    tripId: trip.tripId,
    startDate,
    summary: "Nichts",
    plan,
  });
  expect(same.text).toContain("ändert nichts");
  plan.days[0].title = "Neuer Titel";
  await tool(request, token, "propose_plan", {
    tripId: trip.tripId,
    startDate,
    summary: "Titel geändert.",
    plan,
  });
  await page.reload();
  await page.getByRole("button", { name: "Ansehen" }).click();
  await page.getByRole("checkbox", { name: /: Titel$/ }).check();
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByText("Neuer Titel")).toBeVisible();

  // Am Connector vorbei darf das Token nichts ändern und nichts Privates sehen.
  const direct = {
    apikey: api.publishableKey,
    authorization: `Bearer ${token}`,
    prefer: "return=representation",
  };
  const rest = `${api.url}/rest/v1`;
  const rename = await request.patch(`${rest}/trips?id=eq.${trip.tripId}`, {
    headers: direct,
    data: { name: "Übernommen" },
  });
  expect(rename.status()).toBe(403);
  const create = await request.post(`${rest}/rpc/create_trip`, {
    headers: direct,
    data: { p_name: "Fremd" },
  });
  expect(create.status()).toBe(403);
  for (const table of ["notes", "bookings", "expenses", "profiles"]) {
    const rows = await request.get(`${rest}/${table}`, { headers: direct });
    expect(await rows.json()).toEqual([]);
  }
  const ownApi = await request.get("/api/geocode?q=Oslo", {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(ownApi.status()).toBe(401);
  const account = await request.put(`${issuer}/user`, {
    headers: direct,
    data: { password: "anderes-passwort-123" },
  });
  expect(account.status()).toBe(403);

  // Trennen beendet den Zugriff.
  await page.goto("/einstellungen");
  await expect(page.getByText("/api/mcp")).toBeVisible();
  await page.getByRole("button", { name: "Trennen" }).click();
  await page.getByRole("button", { name: "Trennen" }).last().click();
  await expect(page.getByRole("button", { name: "Trennen" })).toHaveCount(0);
  const refresh = await request.post(`${issuer}/oauth/token`, {
    form: {
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
      client_id: client.client_id,
    },
  });
  expect(refresh.ok()).toBe(false);
});

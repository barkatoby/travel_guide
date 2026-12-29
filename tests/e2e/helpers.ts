import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

const PASSWORD = "test-passwort-123";

/** Schlüssel der lokalen Datenbank. Ein entferntes Projekt wird abgelehnt. */
function localSupabase() {
  const output = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const read = (name: string) =>
    output.match(new RegExp(`^${name}="(.*)"$`, "m"))?.[1] ?? "";
  const url = read("API_URL");
  if (!url.startsWith("http://127.0.0.1")) {
    throw new Error("Die Tests laufen nur gegen die lokale Datenbank.");
  }
  const client = (key: string) =>
    createClient(url, key, { auth: { persistSession: false } });
  return { admin: client(read("SECRET_KEY")), url, client, read };
}

let local: ReturnType<typeof localSupabase> | undefined;
const supabase = () => (local ??= localSupabase());

/** Datenbankzugriff mit den Rechten eines Testkontos, um Daten vorzubereiten. */
export async function clientFor(email: string) {
  const { client, read } = supabase();
  const session = client(read("PUBLISHABLE_KEY"));
  const { error } = await session.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (error) throw error;
  return session;
}

/** Leerer Kartenstil: Die Tests hängen nicht vom Kartenanbieter ab. */
export async function useBlankMap(page: Page) {
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#dde5e3" },
          },
        ],
      },
    }),
  );
}

/** Legt ein bestätigtes, erfundenes Konto an. */
export async function createAccount(name: string): Promise<string> {
  const email = `${name.toLowerCase()}-${crypto.randomUUID()}@example.com`;
  const { error } = await supabase().admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) throw error;
  return email;
}

export async function signIn(page: Page, email: string) {
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(
    page.getByRole("navigation", { name: "Hauptnavigation" }),
  ).toBeVisible();
}

/** Keine Ansicht darf auf dem Gerät seitlich scrollen. */
export async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

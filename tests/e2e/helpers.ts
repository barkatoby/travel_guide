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

/** Erfundene Vorhersage ab heute für die angefragte Zahl von Orten. */
function forecast(url: string) {
  const count = new URL(url).searchParams.get("latitude")!.split(",").length;
  const time = Array.from({ length: 16 }, (_, i) =>
    new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10),
  );
  const fill = (value: number) => time.map(() => value);
  const daily = {
    time,
    weather_code: fill(63),
    temperature_2m_min: fill(4),
    temperature_2m_max: fill(12),
    precipitation_sum: fill(3.5),
    uv_index_max: fill(2),
    wind_gusts_10m_max: fill(11),
    wind_speed_10m_max: fill(5),
  };
  const list = Array.from({ length: count }, () => ({ daily }));
  return count === 1 ? list[0] : list;
}

/** Ersetzt Wetter und Regenradar: Die Tests rufen keine fremden Dienste auf. */
export async function fakeWeather(page: Page) {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: forecast(route.request().url()) }),
  );
  await page.route("https://api.rainviewer.com/**", (route) =>
    route.fulfill({
      json: {
        host: "https://kacheln.example",
        radar: {
          past: [1, 2].map((i) => ({
            time: 1_900_000_000 + i * 600,
            path: `/v2/radar/${i}`,
          })),
        },
      },
    }),
  );
  await page.route("https://kacheln.example/**", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );
}

/** Leerer Kartenstil: Die Tests hängen nicht vom Kartenanbieter ab. */
export async function useBlankMap(page: Page) {
  await fakeWeather(page);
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

/** Nimmt das zweite Konto über eine Einladung in die Reise auf. */
export async function addMember(tripId: string, owner: string, email: string) {
  const invited = await (
    await clientFor(owner)
  ).rpc("create_invitation", {
    p_trip_id: tripId,
    p_role: "editor",
  });
  if (invited.error) throw invited.error;
  const accepted = await (
    await clientFor(email)
  ).rpc("accept_invitation", {
    p_token: invited.data[0].token,
  });
  if (accepted.error) throw accepted.error;
}

/** Adresse und öffentlicher Schlüssel der lokalen Datenbank. */
export function localApi() {
  const { url, read } = supabase();
  return { url, publishableKey: read("PUBLISHABLE_KEY") };
}

/** Öffnet eine Seite über „Mehr“ in der unteren Leiste. */
export async function openFromMore(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Hauptnavigation" })
    .getByRole("link", { name: "Mehr", exact: true })
    .click();
  // Erst dann: Auf der Seite davor stehen zum Teil gleichnamige Links.
  await expect(page).toHaveURL(/\/mehr$/);
  // Zeilen tragen oft den Stand hinter dem Namen.
  await page
    .getByRole("link", { name: new RegExp(`^${name}`) })
    .filter({ visible: true })
    .click();
}

/** Zeigt im Tagesplan alle Tage mit den Knöpfen zum Umplanen. */
export async function editDays(page: Page) {
  await page.getByRole("link", { name: "Alle Tage bearbeiten" }).click();
}

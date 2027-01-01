import { expect, test, type Page } from "@playwright/test";
import { buildPmtiles, rangeResponse } from "../fixtures/pmtiles";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  editDays,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const map = (page: Page) =>
  page.getByRole("region", { name: "Karte", exact: true });
const cancel = (page: Page) =>
  page.getByRole("button", { name: "Laden abbrechen" });
const saved = (page: Page) =>
  page.getByRole("list", { name: "Gespeicherte Karten" });

/** Gültige Vektorkachel: eine leere Ebene mit langem Namen für die Größe. */
function tile() {
  const varint = (n: number) => [(n % 128) | 0x80, Math.floor(n / 128)];
  const name = new TextEncoder().encode("x".repeat(2000));
  const layer = [0x0a, ...varint(name.length), ...name, 0x78, 0x02];
  return new Uint8Array([0x1a, ...varint(layer.length), ...layer]);
}

/** Eine Weltkarte, deren sämtliche Kacheln bis Zoom 14 gleich sind. */
const world = buildPmtiles([
  { tileId: 0, runLength: (4 ** 15 - 1) / 3, data: tile() },
]);

async function fakeArchive(page: Page) {
  await page.route("**/protomaps/openstreetmap/**", async (route) => {
    const response = rangeResponse(
      world,
      route.request().headers().range ?? null,
    );
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
}

async function planTrip(page: Page) {
  const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Kartentour");
  await dialog(page).getByLabel("Beginn").fill(day);
  await dialog(page).getByLabel("Ende").fill(day);
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Kartentour" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  await page.goto(`${tripUrl}/orte`);
  for (const [name, coordinates] of [
    ["Nordplatz", "47.3, 8.01"],
    ["Südplatz", "46.5, 8.4"],
  ]) {
    await page.getByRole("button", { name: "Neuer Ort" }).click();
    await dialog(page).getByLabel("Name").fill(name);
    await dialog(page).getByLabel("Koordinaten").fill(coordinates);
    await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
    await expect(dialog(page)).toBeHidden();
  }
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  const add = page.getByLabel("Zwischenstopp zu Tag 1 hinzufügen");
  await add.selectOption({ label: "Nordplatz" });
  await add.selectOption({ label: "Südplatz" });
  await expect(page.getByRole("list", { name: "Ablauf Tag 1" })).toContainText(
    "Südplatz",
  );
}

test("Karte laden, ohne Netz ansehen und löschen", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await fakeArchive(page);
  await page.goto("/");
  const email = await createAccount("Mika");
  await signIn(page, email);
  await planTrip(page);

  // Beim Öffnen fragt die App und nennt die Größe; „Später“ bleibt stehen.
  await page.goto("/");
  const prompt = page.getByRole("region", { name: "Karte laden" });
  await expect(prompt).toContainText("Offline-Karte für Kartentour");
  await expect(prompt).toContainText("MB laden? Am besten im WLAN.");
  await expectNoSideScroll(page);
  await prompt.getByRole("button", { name: "Laden" }).click();
  await expect(prompt).toBeHidden();

  // Ohne neues Laden der Seite: Das Herunterladen läuft dabei weiter.
  await expect(cancel(page)).toBeHidden({ timeout: 30_000 });
  await page.goto("/einstellungen");
  await expect(saved(page)).toContainText("Kartentour");
  await expect(saved(page)).toContainText("MB, geladen am");
  await expect(saved(page)).not.toContainText("unvollständig");
  await expectNoSideScroll(page);

  // Ein selbst gewählter Ausschnitt von der Kartenseite.
  await page.goto("/karte?reise=");
  await expect(map(page)).toHaveAttribute("data-ready", "true");
  await page
    .getByRole("button", { name: "Ausschnitt offline speichern" })
    .click();
  await page
    .getByRole("region", { name: "Karte laden" })
    .getByRole("button", { name: /^(Laden|Speichern)$/ })
    .click();
  await expect(cancel(page)).toBeHidden({ timeout: 30_000 });

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((done) =>
        navigator.serviceWorker.addEventListener("controllerchange", done),
      );
    }
  });
  await context.setOffline(true);

  // Neustart im Flugmodus: Die Karte kommt vom Gerät.
  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(map(page)).toHaveAttribute("data-ready", "true");
  await expect(page.getByText("Protomaps")).toBeVisible();
  await expect(
    page.getByText("Die Kartendarstellung lässt sich nicht laden."),
  ).toBeHidden();

  await page.goto("/einstellungen");
  await expect(saved(page).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Offline-Funktion prüfen" }).click();
  const result = page.getByRole("list", { name: "Ergebnis der Prüfung" });
  await expect(result.getByRole("listitem")).toHaveText([
    /^✓ App startet/,
    /^✓ Reisedaten/,
    /^✓ Schrift und Symbole/,
    /^✓ Offline-Karten vollständig/,
  ]);
  for (const name of ["Kartentour", "Ausschnitt"]) {
    await page
      .getByRole("button", { name: new RegExp(`^${name}.* löschen$`) })
      .click();
    await dialog(page).getByRole("button", { name: "Löschen" }).click();
    await expect(dialog(page)).toBeHidden();
  }
  await expect(
    page.getByText("Noch keine Karte auf diesem Gerät."),
  ).toBeVisible();
  await expect(page.getByText("Belegt: 0 MB")).toBeVisible();
  expect(errors).toEqual([]);
});

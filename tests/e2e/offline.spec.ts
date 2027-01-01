import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

async function editTrip(page: Page, label: string, value: string) {
  await page.getByRole("button", { name: "Reise bearbeiten" }).click();
  await dialog(page).getByLabel(label).fill(value);
  await dialog(page)
    .getByRole("button", { name: "Änderungen speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();
}

test("Ohne Verbindung starten, ändern und später abgleichen", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  const email = await createAccount("Noa");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Flugmodus");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(title(page, "Flugmodus")).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  const tripId = tripUrl.split("/").pop()!;

  // Erst wenn der Service Worker die Seite steuert, startet sie ohne Netz.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((done) =>
        navigator.serviceWorker.addEventListener("controllerchange", done),
      );
    }
  });
  await context.setOffline(true);

  // Neustart im Flugmodus: dieselbe Adresse, Daten vom Gerät.
  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(title(page, "Flugmodus")).toBeVisible();
  expect(page.url()).toBe(tripUrl);
  await expect(page.getByText("Keine Verbindung.")).toBeVisible();

  await editTrip(page, "Beschreibung", "Unterwegs geschrieben");
  // Die Beschreibung steht nur im Formular.
  await page.getByRole("button", { name: "Reise bearbeiten" }).click();
  await expect(dialog(page).getByLabel("Beschreibung")).toHaveValue(
    "Unterwegs geschrieben",
  );
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();

  await page.goto(`${tripUrl}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Funkloch");
  await dialog(page).getByLabel("Koordinaten").fill("47.0, 8.0");
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(page.getByRole("link", { name: /Funkloch/ })).toBeVisible();

  // Auch Detailseite und Karte funktionieren ohne Netz.
  await page.getByRole("link", { name: /Funkloch/ }).click();
  await expect(title(page, "Funkloch")).toBeVisible();
  await page.goto("/karte");
  await expect(
    page.getByRole("list", { name: "Orte auf der Karte" }),
  ).toContainText("Funkloch");
  await expect(
    page.getByRole("region", { name: "Karte", exact: true }),
  ).toHaveAttribute("data-places", "1");

  await page.goto("/heute");
  await expect(title(page, "Heute")).toBeVisible();

  await page.goto("/abgleich");
  await expect(page.getByText("Wartet auf die Übertragung.")).toHaveCount(3);
  await expectNoSideScroll(page);

  // Nach einem weiteren Neustart ist alles noch da.
  await page.reload();
  await expect(page.getByText("Wartet auf die Übertragung.")).toHaveCount(3);

  // Währenddessen ändert jemand anderes dieselbe Beschreibung.
  const server = await clientFor(email);
  const { error } = await server
    .from("trips")
    .update({ description: "Am Schreibtisch geändert" })
    .eq("id", tripId);
  expect(error).toBeNull();

  await context.setOffline(false);
  await expect(
    page.getByText("Jemand anderes hat dasselbe inzwischen geändert."),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByText("Server: Am Schreibtisch geändert"),
  ).toBeVisible();
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Meine Fassung behalten" }).click();
  await expect(page.getByText("Alles ist übertragen.")).toBeVisible();

  const trip = await server
    .from("trips")
    .select("description")
    .eq("id", tripId)
    .single();
  expect(trip.data?.description).toBe("Unterwegs geschrieben");
  const places = await server
    .from("trip_places")
    .select("places(name)")
    .eq("trip_id", tripId);
  expect(places.data).toHaveLength(1);

  // Abmelden entfernt die Daten vom Gerät.
  await page.goto("/einstellungen");
  await page.getByRole("button", { name: "Abmelden", exact: true }).click();
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  const databases = await page.evaluate(async () =>
    (await indexedDB.databases()).map((db) => db.name),
  );
  expect(databases.filter((name) => name?.startsWith("travel-"))).toEqual([]);
  expect(errors).toEqual([]);
});

import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  editDays,
} from "./helpers";

test.use({
  geolocation: { latitude: 47.0, longitude: 8.0 },
  permissions: ["geolocation"],
});

const dialog = (page: Page) => page.getByRole("dialog");

async function createPlace(
  page: Page,
  name: string,
  coordinates: string,
  category = "Ohne Kategorie",
) {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  await dialog(page).getByLabel("Kategorie").selectOption({ label: category });
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("Orte und Etappen auf der Karte", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  const email = await createAccount("Kai");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Kartentour");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Kartentour" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  const tripId = tripUrl.split("/").pop()!;

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Nordplatz", "47.01, 8.01", "Natur");
  await createPlace(page, "Südplatz", "46.5, 8.4");
  await createPlace(page, "Irgendwo", "");

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  const add = page.getByLabel("Zwischenstopp zu Tag 1 hinzufügen");
  await add.selectOption({ label: "Nordplatz" });
  await add.selectOption({ label: "Südplatz" });
  await expect(page.getByRole("list", { name: "Ablauf Tag 1" })).toContainText(
    "Südplatz",
  );

  // Eine gespeicherte Route, wie sie später die Streckenberechnung anlegt.
  const { error } = await (await clientFor(email)).from("routes").insert({
    trip_id: tripId,
    kind: "actual",
    path: "SRID=4326;LINESTRING(8.01 47.01, 8.2 46.8, 8.4 46.5)",
  });
  expect(error).toBeNull();

  // Neu laden, damit der Abgleich die fremd angelegte Route holt.
  await page.goto("/karte");
  const map = page.getByRole("region", { name: "Karte" });
  const list = page.getByRole("list", { name: "Orte auf der Karte" });
  await expect(map).toHaveAttribute("data-ready", "true");
  await expect(map).toHaveAttribute("data-places", "2");
  await expect(map).toHaveAttribute("data-lines", "2");
  await expect(page.getByText("1 ohne Koordinaten fehlen hier.")).toBeVisible();
  await expectNoSideScroll(page);

  // Auswahl über die Liste, mit Details und externer Navigation.
  await list.getByRole("button", { name: /Nordplatz/ }).click();
  const panel = page.getByRole("region", { name: "Ausgewählter Ort" });
  await expect(panel).toContainText("47.01000, 8.01000");
  await expect(
    panel.getByRole("link", { name: "Google Maps" }),
  ).toHaveAttribute("href", /destination=47\.01,8\.01$/);

  // Der gewählte Ort liegt in der Mitte: Ein Klick auf den Marker wählt ihn.
  await panel.getByRole("button", { name: "Auswahl schließen" }).click();
  await list.getByRole("button", { name: /Südplatz/ }).click();
  await panel.getByRole("button", { name: "Auswahl schließen" }).click();
  await expect(panel).toBeHidden();
  await expect(async () => {
    await map.locator("canvas").click();
    await expect(panel).toContainText("Südplatz", { timeout: 500 });
  }).toPass();

  // Ebenen und Kategorien.
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByText("Ebenen", { exact: true }).click();
  await page.getByLabel("Tatsächliche Routen").uncheck();
  await expect(map).toHaveAttribute("data-lines", "1");
  await page.getByLabel("Natur", { exact: true }).uncheck();
  await expect(map).toHaveAttribute("data-places", "1");
  await page.getByLabel("Natur", { exact: true }).check();

  // Standort und Umkreis.
  await page.getByRole("button", { name: "Mein Standort" }).click();
  await expect(panel).toContainText("entfernt (Luftlinie)");
  await page.getByLabel("Umkreis").selectOption("5");
  await expect(map).toHaveAttribute("data-places", "1");
  await expect(list).toContainText("Nordplatz");
  await expectNoSideScroll(page);

  // Von der Detailseite zurück auf die Karte.
  await page.getByLabel("Umkreis").selectOption("");
  await list.getByRole("button", { name: /Nordplatz/ }).click();
  await panel.getByRole("link", { name: "Alle Details" }).click();
  await page.getByRole("link", { name: "Auf der Karte zeigen" }).click();
  await expect(panel).toContainText("Nordplatz");
  expect(errors).toEqual([]);
});

test("Ohne Kartenstil bleibt die Liste nutzbar", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await signIn(page, await createAccount("Lou"));
  await page.goto("/karte");
  await expect(page.getByRole("alert").first()).toContainText(
    "lässt sich nicht laden",
  );
});

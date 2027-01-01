import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  editDays,
} from "./helpers";

// Die Tests rufen keine fremden Dienste auf: Die eigenen Schnittstellen werden
// im Browser abgefangen.

const dialog = (page: Page) => page.getByRole("dialog");

async function createPlace(page: Page, name: string, coordinates: string) {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("Programm des Tages und Tankstopp", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const searches: string[] = [];
  await useBlankMap(page);
  await page.route("**/api/routes/calculate", (route) => {
    const body = route.request().postDataJSON();
    return route.fulfill({
      json: {
        data: {
          path: [body.points[0], body.points.at(-1)],
          distanceM: 900_000,
          durationS: 36_000,
          hasFerry: false,
          unpavedM: 0,
        },
      },
    });
  });
  await page.route("**/api/places/search?*", (route) => {
    searches.push(route.request().url());
    return route.fulfill({
      json: {
        data: {
          truncated: false,
          hits: [
            {
              name: "Zapfsäule Nord",
              coordinates: { lat: 47.4, lng: 8.5 },
              address: "Landstraße 1",
              countryCode: "CH",
              website: "",
              openingHours: null,
              sourceUrl: null,
              distanceM: 1200,
            },
          ],
        },
      },
    });
  });

  await page.goto("/");
  const email = await createAccount("Toni");
  await signIn(page, email);

  await page.goto("/einstellungen");
  await page.getByRole("button", { name: "Fahrzeug hinzufügen" }).click();
  await dialog(page)
    .getByLabel("Modell")
    .selectOption("Land Rover Defender 110 D300 (L663)");
  await expect(dialog(page).getByLabel("Tankgröße (l)")).toBeHidden();
  await expect(
    dialog(page).getByText("Tankgröße laut Hersteller: 89 l"),
  ).toBeVisible();
  await dialog(page).getByLabel("Verbrauch (l/100 km)").fill("10,2");
  await dialog(page)
    .getByRole("button", { name: "Fahrzeug speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();

  await page
    .getByRole("link", { name: "Alle Fahrzeugdetails" })
    .first()
    .click();
  await expect(page.getByText("10,2 l/100 km")).toBeVisible();
  await expect(page.getByText("etwa 873 km")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Tanktour");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Tanktour" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  await page
    .getByLabel("Fahrzeug für die Routen")
    .selectOption({ label: "Land Rover Defender 110 D300 (L663)" });

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Hafen", "47, 8");
  await createPlace(page, "Berg", "47.5, 8.6");

  await page.goto(`${tripUrl}/buchungen`);
  await page.getByRole("button", { name: "Neue Buchung" }).click();
  await dialog(page).getByLabel("Bezeichnung").fill("Fähre zur Insel");
  await dialog(page).getByLabel("Art").selectOption("ferry");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01T17:00");
  await dialog(page).getByRole("button", { name: "Buchung speichern" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption({ label: "Hafen" });
  await dialog(page).getByLabel("Ziel").selectOption({ label: "Berg" });
  await dialog(page).getByLabel("Notizen für alle").fill("Früh losfahren.");
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();

  const program = page.getByRole("region", { name: "Programm Tag 1" });
  await expect(program.getByText("Früh losfahren.")).toBeVisible();
  await expect(program.getByText("17:00")).toBeVisible();
  await expect(program.getByText("Fähre zur Insel")).toBeVisible();

  await expect(
    page.getByText("Spätestens nach etwa 654 km tanken"),
  ).toBeVisible();
  await page.getByLabel("Tankstellen dort suchen, Tag 1").click();
  await expect(
    page.getByRole("link", { name: "Zapfsäule Nord" }),
  ).toBeVisible();
  expect(searches.at(-1)).toContain("kind=fuel");
  await expectNoSideScroll(page);
  if (process.env.SHOT) {
    await page.screenshot({ path: process.env.SHOT, fullPage: true });
  }
  expect(errors).toEqual([]);
});

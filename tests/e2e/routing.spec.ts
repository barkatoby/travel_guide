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

const hits = [
  {
    name: "Hafen",
    address: "Hafenweg 1, Beispielstadt",
    coordinates: { lat: 47, lng: 8 },
    countryCode: "CH",
  },
];

async function createPlace(page: Page, name: string, coordinates?: string) {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  if (coordinates) {
    await dialog(page).getByLabel("Name").fill(name);
    await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  } else {
    await dialog(page).getByLabel("Suchen").fill("Hafen");
    await dialog(page)
      .getByRole("button", { name: /Hafenweg/ })
      .click();
    await expect(dialog(page).getByLabel("Name")).toHaveValue(name);
    await expect(dialog(page).getByLabel("Koordinaten")).toHaveValue(/47/);
  }
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("Suche, Fahrzeug und Straßenroute", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const requests: Record<string, unknown>[] = [];
  await useBlankMap(page);
  await page.route("**/api/geocode?*", (route) =>
    route.fulfill({ json: { data: hits } }),
  );
  await page.route("**/api/routes/calculate", (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    return route.fulfill({
      json: {
        data: {
          path: [body.points[0], { lat: 47.3, lng: 8.4 }, body.points.at(-1)],
          distanceM: body.unpaved ? 111_000 : 123_000,
          durationS: 5400,
          hasFerry: true,
          unpavedM: body.unpaved ? 9000 : 0,
          info: { ferries: [[0, 1]] },
        },
      },
    });
  });

  await page.goto("/");
  const email = await createAccount("Kai");
  await signIn(page, email);

  await page.goto("/einstellungen");
  await page.getByRole("button", { name: "Fahrzeug hinzufügen" }).click();
  await dialog(page).getByLabel("Name").fill("Bus");
  await dialog(page).getByLabel("Höhe (m)", { exact: true }).fill("2,35");
  await dialog(page).getByLabel("Breite (m)", { exact: true }).fill("2");
  await dialog(page).getByLabel("Dachaufbau").fill("0,4");
  await dialog(page)
    .getByRole("button", { name: "Fahrzeug speichern" })
    .click();
  await expect(page.getByText("Höhe 2,85 m")).toBeVisible();
  await expectNoSideScroll(page);

  await page.getByRole("button", { name: "Fahrzeug hinzufügen" }).click();
  await dialog(page)
    .getByLabel("Modell")
    .selectOption("Land Rover Defender 110 D300 (L663)");
  await expect(
    dialog(page).getByLabel("Höhe (m)", { exact: true }),
  ).toHaveValue("1,97");
  await expect(
    dialog(page).getByLabel("Breite (m)", { exact: true }),
  ).toHaveValue("2,11");
  await dialog(page)
    .getByLabel("Reifen (Marke und Größe)")
    .selectOption("Goodyear Wrangler 255/65 R19");
  await dialog(page).getByLabel("Druck vorn (bar)").fill("2,4");
  await dialog(page)
    .getByRole("button", { name: "Fahrzeug speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();

  await page
    .getByRole("link", { name: "Alle Fahrzeugdetails" })
    .first()
    .click();
  const sheet = page.getByRole("article", { name: /Defender/ });
  await expect(sheet.getByText("3.500 kg / 3.495 kg")).toBeVisible();
  await expect(sheet.getByText("2,4 bar")).toBeVisible();
  await expect(sheet.getByText("5,02 m", { exact: true })).toBeVisible();
  await expect(sheet.getByText("Goodyear Wrangler 255/65 R19")).toBeVisible();
  await expect(sheet.getByText("1,0 bis 1,3 bar")).toBeVisible();
  await expect(sheet.getByText(/weicher Sand 1,0 bis 1,1 bar/)).toBeVisible();
  await expectNoSideScroll(page);

  await page.goto("/");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Routentour");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Routentour" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  await page.getByLabel("Fahrzeug für die Routen").selectOption("Bus");
  await expect(page.getByText("Höhe 2,85 m inkl. Reserve")).toBeVisible();

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Hafen");
  await createPlace(page, "Berg", "47.5, 8.6");

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption({ label: "Hafen" });
  await dialog(page).getByLabel("Ziel").selectOption({ label: "Berg" });
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();

  await expect(page.getByText("123 km · ca. 1:30 h · mit Fähre")).toBeVisible();
  expect(requests.at(-1)).toMatchObject({ height: 2.85, avoidFerries: false });

  await expect(page.getByText(/Mit Schotter: 111 km/)).toBeVisible();
  await page.getByLabel("Fähre vermeiden, Tag 1").check();
  await expect(page.getByText("Fähre nötig")).toBeVisible();
  expect(requests.at(-1)).toMatchObject({ avoidFerries: true });
  await expectNoSideScroll(page);

  // Route und Alternative stehen wieder, dann die Alternative übernehmen.
  await expect(page.getByText(/Mit Schotter: 111 km/)).toBeVisible();
  await page.getByLabel("Schotter-Alternative nehmen, Tag 1").click();
  await expect(
    page.getByText("111 km · ca. 1:30 h · mit Fähre · 9 km Schotter"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Offroad-Abschnitt: Reifendruck anpassen" }),
  ).toBeVisible();
  const count = requests.length;

  await page.goto(tripUrl);
  await expect(page.getByText(/111 km · ca. 1:30 h/).first()).toBeVisible();
  // Noch einmal öffnen rechnet nicht noch einmal.
  expect(requests).toHaveLength(count);
  expect(errors).toEqual([]);
});

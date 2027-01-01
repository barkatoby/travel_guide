import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  editDays,
} from "./helpers";

// Routendienst und Adresssuche werden im Browser abgefangen.

const dialog = (page: Page) => page.getByRole("dialog");

async function createPlace(page: Page, name: string, coordinates: string) {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("Gefahrene Etappe erfassen und mit dem Plan vergleichen", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.route("**/api/geocode?*", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            name: "Badestelle",
            address: "Seeweg 2, Beispielstadt",
            coordinates: { lat: 47.2, lng: 8.9 },
            countryCode: "CH",
          },
        ],
      },
    }),
  );
  // Je Station 50 km, damit sich Plan und Gefahrenes unterscheiden.
  await page.route("**/api/routes/calculate", (route) => {
    const { points } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        data: {
          path: points,
          distanceM: (points.length - 1) * 50_000,
          durationS: (points.length - 1) * 3600,
          hasFerry: false,
          unpavedM: 0,
        },
      },
    });
  });

  await page.goto("/");
  const email = await createAccount("Toni");
  await signIn(page, email);
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Fahrtenbuch");
  await dialog(page).getByLabel("Beginn").fill("2026-05-01");
  await dialog(page).getByLabel("Ende").fill("2026-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Fahrtenbuch" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Startplatz", "47.0, 8.0");
  await createPlace(page, "Aussicht", "47.1, 8.2");
  await createPlace(page, "Zielort", "47.3, 8.4");

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption("Startplatz");
  await dialog(page).getByLabel("Ziel").selectOption("Zielort");
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();
  await page
    .getByLabel("Zwischenstopp zu Tag 1 hinzufügen")
    .selectOption("Aussicht");
  await expect(page.getByText("100 km · ca. 2:00 h")).toBeVisible();

  await page.getByRole("button", { name: "Gefahren erfassen, Tag 1" }).click();
  await dialog(page).getByLabel("Aussicht", { exact: true }).uncheck();
  await dialog(page).getByLabel("Suchen").fill("Bade");
  await dialog(page)
    .getByRole("button", { name: /Seeweg/ })
    .click();
  // Die Badestelle lag vor dem Ziel.
  await dialog(page)
    .getByRole("button", { name: "Badestelle früher besucht" })
    .click();
  await expectNoSideScroll(page);
  await dialog(page)
    .getByRole("button", { name: "Gefahrenes speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();

  const driven = page.getByRole("region", { name: "Gefahren Tag 1" });
  await expect(driven).toContainText("Gefahren: 100 km · ca. 2:00 h");
  await expect(driven).toContainText("Startplatz → Badestelle → Zielort");
  await expect(driven).toContainText("Ausgelassen: Aussicht");
  await expect(driven).toContainText("Zusätzlich: Badestelle");
  await expect(page.getByText("Gefahren an 1 Tag: 100 km")).toBeVisible();
  await expectNoSideScroll(page);
  if (process.env.SHOTS) {
    await page.screenshot({
      path: `${process.env.SHOTS}/${test.info().project.name}.png`,
      fullPage: true,
    });
  }

  // Die Aufzeichnung kommt beim Server an.
  const db = await clientFor(email);
  await expect
    .poll(async () => {
      const { data } = await db
        .from("routes")
        .select("distance_m, route_stops(position, deleted_at)")
        .eq("kind", "actual")
        .is("deleted_at", null);
      return data?.map((r) => [r.distance_m, r.route_stops.length]);
    })
    .toEqual([[100_000, 3]]);
  await page.reload();
  await expect(driven).toContainText("Startplatz → Badestelle → Zielort");

  // Ändern: Die Aussicht war doch dabei.
  await page.getByRole("button", { name: "Gefahrenes ändern, Tag 1" }).click();
  await dialog(page).getByLabel("Aussicht", { exact: true }).check();
  await dialog(page)
    .getByRole("button", { name: "Gefahrenes speichern" })
    .click();
  await expect(driven).toContainText("Gefahren: 150 km");
  await expect(driven).toContainText("+50 km gefahren");

  await page.goto("/karte");
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByText("Ebenen").click();
  await expect(page.getByLabel("Tatsächliche Routen")).toBeChecked();
  await expect(page.getByText("Gefahren: 150 km.")).toBeVisible();

  await page.goto(`${tripUrl}/planung`);
  await editDays(page);
  await page
    .getByRole("button", { name: "Aufzeichnung löschen, Tag 1" })
    .click();
  await dialog(page).getByRole("button", { name: "Löschen" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(driven).toBeHidden();
  // Auch der Server kennt die Aufzeichnung nicht mehr.
  await expect
    .poll(async () => {
      const { data } = await db
        .from("routes")
        .select("id")
        .eq("kind", "actual")
        .is("deleted_at", null);
      return data?.length;
    })
    .toBe(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Gefahren erfassen, Tag 1" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

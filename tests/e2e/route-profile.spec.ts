import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  editDays,
} from "./helpers";

// Die Routenberechnung wird im Browser abgefangen.

const dialog = (page: Page) => page.getByRole("dialog");

async function createPlace(page: Page, name: string, coordinates: string) {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("Routenart je Reise und Tag wählen", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.route("**/api/routes/calculate", (route) => {
    const { points, profile } = route.request().postDataJSON();
    const scenic = profile === "scenic";
    return route.fulfill({
      json: {
        data: {
          path: points,
          distanceM: scenic ? 130_000 : 100_000,
          durationS: scenic ? 9000 : 7200,
          hasFerry: false,
          unpavedM: 0,
          ...(scenic && {
            info: { water: 40, forest: 30, viewpoints: 2 },
          }),
          ...(profile === "eco" && { info: { maxKmh: 90, savedPercent: 8 } }),
        },
      },
    });
  });

  await page.goto("/");
  const email = await createAccount("Robin");
  await signIn(page, email);
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Seenrunde");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Seenrunde" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Startplatz", "47.0, 8.0");
  await createPlace(page, "Zielort", "47.3, 8.4");
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption("Startplatz");
  await dialog(page).getByLabel("Ziel").selectOption("Zielort");
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();

  const day = page.getByRole("group", { name: "Route Tag 1" });
  const chosen = (name: string) =>
    expect(day.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  await chosen("Schnell");
  await expect(page.getByText("100 km · ca. 2:00 h")).toBeVisible();

  // Standard der Reise: Der Tag folgt ihm.
  await page.goto(tripUrl);
  const standard = page
    .getByRole("group", { name: "Routen standardmäßig" })
    .getByRole("button", { name: "Schön" });
  await standard.click();
  await expect(standard).toHaveAttribute("aria-pressed", "true");
  await page.goto(`${tripUrl}/planung`);
  await editDays(page);
  await chosen("Schön");
  await expect(
    page.getByText("Schön: 40 % am Wasser, 30 % im Wald, 2 Aussichtspunkte."),
  ).toBeVisible();
  await expect(page.getByText("130 km · ca. 2:30 h")).toBeVisible();

  // Abweichung für den Tag.
  await day.getByRole("button", { name: "Sparsam" }).click();
  await chosen("Sparsam");
  await expect(page.getByText("geschätzt 8 % weniger Verbrauch")).toBeVisible();
  await expectNoSideScroll(page);
  if (process.env.SHOTS) {
    await page.screenshot({
      path: `${process.env.SHOTS}/profile-${test.info().project.name}.png`,
      fullPage: true,
    });
  }

  const db = await clientFor(email);
  await expect
    .poll(async () => {
      const { data } = await db
        .from("trip_days")
        .select("route_profile, trips(route_profile)");
      return data?.map((d) => [
        d.route_profile,
        [d.trips].flat()[0]?.route_profile,
      ]);
    })
    .toEqual([["eco", "scenic"]]);
  await page.reload();
  await chosen("Sparsam");
  expect(errors).toEqual([]);
});

test("Bei schlechtem Wetter ein Ziel drinnen als Plan B", async ({ page }) => {
  await useBlankMap(page);
  const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  // Statt der Testvorhersage aus den Helfern: starker Regen an jedem Tag.
  await page.route("https://api.open-meteo.com/**", (route) => {
    const url = new URL(route.request().url());
    const count = url.searchParams.get("latitude")!.split(",").length;
    const time = Array.from({ length: 16 }, (_, i) =>
      new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10),
    );
    const fill = (value: number) => time.map(() => value);
    const daily = {
      time,
      weather_code: fill(65),
      temperature_2m_min: fill(4),
      temperature_2m_max: fill(9),
      precipitation_sum: fill(12),
      uv_index_max: fill(1),
      wind_gusts_10m_max: fill(8),
      wind_speed_10m_max: fill(4),
    };
    const list = Array.from({ length: count }, () => ({ daily }));
    return route.fulfill({ json: count === 1 ? list[0] : list });
  });
  await page.route("**/api/places/search?*", (route) =>
    route.fulfill({
      json: {
        data: {
          truncated: false,
          hits: [
            {
              name: "Stadtmuseum",
              coordinates: { lat: 47.31, lng: 8.41 },
              address: "Museumsgasse 1",
              countryCode: "CH",
              website: "",
              openingHours: null,
              sourceUrl: "https://www.openstreetmap.org/node/1",
              distanceM: 1200,
            },
          ],
        },
      },
    }),
  );

  await page.goto("/");
  const email = await createAccount("Alex");
  await signIn(page, email);
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Regentour");
  await dialog(page).getByLabel("Beginn").fill(day);
  await dialog(page).getByLabel("Ende").fill(day);
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Regentour" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Zielort", "47.3, 8.4");
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Ziel").selectOption("Zielort");
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();

  const rain = page.getByRole("region", { name: "Schlechtes Wetter Tag 1" });
  await expect(rain).toContainText("12 mm Niederschlag");
  await rain
    .getByRole("button", { name: "Stadtmuseum als Plan B, Tag 1" })
    .click();
  await expect(rain).toContainText("Plan B: Stadtmuseum");
  await expectNoSideScroll(page);
  if (process.env.SHOTS) {
    await page.screenshot({
      path: `${process.env.SHOTS}/rain-${test.info().project.name}.png`,
      fullPage: true,
    });
  }

  const db = await clientFor(email);
  await expect
    .poll(async () => {
      const { data } = await db.from("trip_days").select("rain_place_id");
      return !!data?.[0]?.rain_place_id;
    })
    .toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Plan B entfernen, Tag 1" }).click();
  await expect(rain).not.toContainText("Plan B: Stadtmuseum");
});

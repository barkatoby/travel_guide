import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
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
  await expect(
    page.getByRole("heading", { level: 1, name: "Seenrunde" }),
  ).toBeVisible();
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Startplatz", "47.0, 8.0");
  await createPlace(page, "Zielort", "47.3, 8.4");
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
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

import { expect, test, type Page } from "@playwright/test";
import {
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

test("Wetter je Station, am Standort und als Regenradar", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount("Wim"));

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Wettertour");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const weather = page.getByRole("region", { name: "Wetter" });
  await expect(weather).toContainText("Orte mit Koordinaten");
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Hafen");
  await dialog(page).getByLabel("Koordinaten").fill("47.01, 8.01");
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  await page
    .getByLabel("Zwischenstopp zu Tag 1 hinzufügen")
    .selectOption({ label: "Hafen" });
  await expect(page.getByRole("list", { name: "Ablauf Tag 1" })).toContainText(
    "Hafen",
  );

  await page.goto(tripUrl);
  await expect(weather).toContainText("Hafen");
  await expect(weather).toContainText("außerhalb der Vorhersage");
  const rows = weather.getByRole("row");
  await expect(rows.nth(1)).toContainText("Hafen");
  await expect(rows.nth(1)).toContainText("4 / 12°");
  await expect(rows.nth(1)).toContainText("Böen 11");
  await expect(
    weather.getByRole("link", { name: "Open-Meteo.com" }),
  ).toBeVisible();

  await weather
    .getByRole("button", { name: "Wetter an meinem Standort" })
    .click();
  // Der eigene Standort steht ganz vorne, auch nach dem erneuten Öffnen.
  await expect(rows.nth(1)).toContainText("Mein Standort");
  await expect(rows.nth(2)).toContainText("Hafen");
  await page.reload();
  await expect(rows.nth(1)).toContainText("Mein Standort");

  const map = page.getByRole("region", { name: "Karte" }).last();
  await expect(map).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Regenradar", { exact: true }).check();
  await expect(page.getByText(/Gemessen um/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Regenradar von RainViewer" }),
  ).toBeVisible();
  await page.getByLabel("Zeitpunkt des Regenradars").press("ArrowLeft");
  await page.getByLabel("Regenradar", { exact: true }).uncheck();
  await expect(page.getByText(/Gemessen um/)).toBeHidden();

  // Fällt der Dienst aus, bleibt der gespeicherte Stand stehen.
  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  await weather.getByRole("button", { name: "Aktualisieren" }).click();
  await expect(weather).toContainText("gespeichert");
  await expect(weather).toContainText("4 / 12°");
  await expectNoSideScroll(page);
  expect(errors).toEqual([]);
});

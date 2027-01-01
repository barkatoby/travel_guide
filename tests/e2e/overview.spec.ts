import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  openFromMore,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

test("Übersicht, Packliste und offene Punkte", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount("Uma"));

  await page.goto("/reisen");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Übersichtsreise");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-03");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("region", { name: "Bis zur Abfahrt" }),
  ).toBeVisible();
  await expectNoSideScroll(page);
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await openFromMore(page, "Packliste");
  await page.getByLabel("Gegenstand").fill("Regenjacke");
  await page.getByLabel("Gruppe (optional)").fill("Kleidung");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await page.getByLabel("Regenjacke", { exact: true }).check();
  await expect(page.getByText("1 von 1 gepackt")).toBeVisible();
  await expectNoSideScroll(page);

  await openFromMore(page, "Offen");
  await page.getByRole("textbox", { name: "Punkt" }).fill("Fähre prüfen");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByLabel("Fähre prüfen", { exact: true })).toBeVisible();

  await page.goto(tripUrl);
  // Alles gepackt: Die Packliste entfällt auf dem Dashboard.
  await expect(
    page.getByRole("region", { name: "Bis zur Abfahrt" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Packliste" })).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Offene Punkte" }),
  ).toContainText("Fähre prüfen");
  await expectNoSideScroll(page);

  // Beim Öffnen erscheint gleich das Dashboard der anstehenden Reise.
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Übersichtsreise" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Packliste" })).toHaveCount(0);
  const back = page.getByRole("button", { name: "Zurück" });
  await expect(back).toHaveCount(0);

  // Jede Kachel führt in ihren Bereich.
  for (const [tile, url] of [
    ["Bis zur Abfahrt", /\/planung$/],
    ["Zeitstrahl", /\/planung$/],
    [/^Gefahren/, /\/karte\?reise=/],
    ["Kosten", /\/budget$/],
  ] as const) {
    await page
      .getByRole("main")
      .getByRole("link", { name: tile, exact: typeof tile === "string" })
      .click();
    await expect(page).toHaveURL(url);
    await back.click();
    await expect(page).toHaveURL(/\/$/);
  }

  // „Heute“ zeigt den ersten Reisetag schon vorher.
  await page
    .getByRole("navigation", { name: "Hauptnavigation" })
    .getByRole("link", { name: "Heute" })
    .click();
  await expect(page.getByText(/Start in \d+ Tagen/)).toBeVisible();
  await expectNoSideScroll(page);
  await page.goto("/");

  // Das Wetter lässt sich zuklappen; das Gerät merkt es sich.
  const toggle = page
    .getByRole("region", { name: "Wetter", exact: true })
    .getByRole("button", { name: "Wetter", exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expectNoSideScroll(page);

  await openFromMore(page, "Packliste");
  await expect(
    page
      .getByRole("heading", { name: "Packliste" })
      .or(page.getByLabel("Gegenstand"))
      .first(),
  ).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/mehr$/);
  await back.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(back).toHaveCount(0);
  expect(errors).toEqual([]);
});

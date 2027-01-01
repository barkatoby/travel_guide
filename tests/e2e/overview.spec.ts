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
  const today = page.getByRole("region", { name: "Heute" });
  await expect(today).toContainText("Start in");
  await expectNoSideScroll(page);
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
  await expect(page.getByRole("region", { name: "Packliste" })).toContainText(
    "1 von 1 gepackt",
  );
  await expect(
    page.getByRole("region", { name: "Offene Punkte" }),
  ).toContainText("Fähre prüfen");
  await expectNoSideScroll(page);

  // Beim Öffnen erscheint gleich das Dashboard der anstehenden Reise.
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Übersichtsreise" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Heute" })).toBeVisible();
  const back = page.getByRole("button", { name: "Zurück" });
  await expect(back).toHaveCount(0);

  // Jede Kachel führt in ihren Bereich.
  for (const [tile, url] of [
    [/^Dauer/, /\/planung$/],
    [/^Nächstes Ziel/, /\/planung$/],
    [/^Strecke/, /\/karte\?reise=/],
    [/^Kosten/, /\/budget$/],
  ] as const) {
    await page.getByRole("link", { name: tile }).click();
    await expect(page).toHaveURL(url);
    await back.click();
    await expect(page).toHaveURL(/\/$/);
  }

  // Wetter und Tagesplan lassen sich zuklappen; das Gerät merkt es sich.
  for (const name of ["Wetter", "Tagesplan"]) {
    const toggle = page
      .getByRole("region", { name, exact: true })
      .getByRole("button", { name, exact: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  }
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

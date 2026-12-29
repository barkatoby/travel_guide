import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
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
  const today = page.getByRole("region", { name: "Heute" });
  await expect(today).toContainText("Start in");
  await expectNoSideScroll(page);
  const tripUrl = page.url();

  await page.getByRole("link", { name: "Packliste", exact: true }).click();
  await page.getByLabel("Gegenstand").fill("Regenjacke");
  await page.getByLabel("Gruppe (optional)").fill("Kleidung");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await page.getByLabel("Regenjacke", { exact: true }).check();
  await expect(page.getByText("1 von 1 gepackt")).toBeVisible();
  await expectNoSideScroll(page);

  await page.getByRole("link", { name: "Offen", exact: true }).click();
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
  expect(errors).toEqual([]);
});

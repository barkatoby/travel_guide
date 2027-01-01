import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  openFromMore,
  signIn,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

test("Vom Land der Reise zu den Verkehrsregeln", async ({ page }) => {
  await page.goto("/");
  await signIn(page, await createAccount("Lea"));
  await openFromMore(page, "Alle Reisen");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Nordtour");
  await dialog(page).getByLabel("Länder").fill("NO");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);

  await page.getByRole("link", { name: "Norwegen" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Norwegen" }),
  ).toBeVisible();
  await expect(page.getByText("Rechtsverkehr")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tempolimits" })).toContainText(
    "Innerorts50",
  );
  await expectNoSideScroll(page);

  await page.goto("/laender/jp");
  await expect(page.getByText(/noch keine Verkehrsregeln/)).toBeVisible();
});

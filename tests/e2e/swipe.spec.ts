import { expect, test, type Page } from "@playwright/test";
import { createAccount, openFromMore, signIn } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

/** Wischt mit einem Finger waagerecht über die Überschrift des Tages. */
async function swipe(page: Page, dx: number) {
  await page.getByRole("heading", { name: /^Tag \d/ }).evaluate((el, dx) => {
    const touch = (clientX: number) =>
      new Touch({ identifier: 1, target: el, clientX, clientY: 200 });
    const fire = (type: string, x: number, active: boolean) =>
      el.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          touches: active ? [touch(x)] : [],
          changedTouches: [touch(x)],
        }),
      );
    fire("touchstart", 200, true);
    fire("touchend", 200 + dx, false);
  }, dx);
}

test.use({ hasTouch: true });

test("Durch die Reisetage wischen", async ({ page }) => {
  await page.goto("/");
  await signIn(page, await createAccount("Wim"));
  await openFromMore(page, "Alle Reisen");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Wischreise");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-03");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await page.goto(`${page.url()}/planung`);
  await page.getByRole("button", { name: "3 Reisetage anlegen" }).click();
  await page.getByRole("link", { name: /Tag 1/ }).click();
  // Erst in der Tagesansicht gibt es nur noch eine Überschrift.
  await expect(
    page.getByRole("button", { name: "Nächster Tag" }),
  ).toBeVisible();

  const day = (n: number) =>
    expect(page.getByRole("heading", { name: `Tag ${n}` })).toBeVisible();
  await day(1);
  await swipe(page, -120);
  await day(2);
  await swipe(page, -120);
  await day(3);
  // Nach dem letzten Tag ist Schluss.
  await swipe(page, -120);
  await day(3);
  await swipe(page, 120);
  await day(2);
  await page.getByRole("button", { name: "Nächster Tag" }).click();
  await day(3);

  // Beim Bearbeiten bleibt der Tag stehen.
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  await swipe(page, 120);
  await day(3);

  // „Zurück“ führt zur Liste, nicht durch die gewischten Tage.
  await page.goBack();
  await expect(page.getByRole("link", { name: /Tag 1/ })).toBeVisible();
});

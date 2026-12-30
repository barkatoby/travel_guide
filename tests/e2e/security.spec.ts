import { expect, test, type Page } from "@playwright/test";
import { clientFor, createAccount, signIn, useBlankMap } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

async function createTrip(page: Page, name: string) {
  await page.goto("/reisen");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return page.url();
}

test("Schutz-Header gelten, ohne die App zu behindern", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) {
      violations.push(message.text());
    }
  });
  await useBlankMap(page);

  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  await signIn(page, await createAccount("Kim"));
  await page.goto("/karte");
  await expect(page.locator("canvas").first()).toBeVisible();
  expect(violations).toEqual([]);
});

test("Ein in eine zweite Reise übernommener Ort ist eine Kopie", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await useBlankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount("Robin"));

  const first = await createTrip(page, "Reise eins");
  await page.goto(`${first}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Aussichtspunkt");
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  const original = page.getByRole("link", { name: /Aussichtspunkt/ });
  await expect(original).toBeVisible();
  const originalUrl = await original.getAttribute("href");

  const second = await createTrip(page, "Reise zwei");
  await page.goto(`${second}/orte`);
  await page
    .getByLabel("Vorhandenen Ort zur Reise hinzufügen")
    .selectOption({ label: "Aussichtspunkt" });
  const copy = page.getByRole("link", { name: /Aussichtspunkt/ });
  await expect(copy).toBeVisible();
  expect(await copy.getAttribute("href")).not.toBe(originalUrl);

  // Nach dem Abgleich bleibt die Kopie, die Datenbank hat sie angenommen.
  await page.reload();
  await expect(copy).toBeVisible();
});

test("Passwort ändern verlangt das alte; überall abmelden", async ({
  page,
}) => {
  await page.goto("/");
  const email = await createAccount("Jona");
  await signIn(page, email);
  const other = await clientFor(email);

  await page.goto("/einstellungen");
  await page.getByLabel("Aktuelles Passwort").fill("falsch-geraten");
  await page.getByLabel("Neues Passwort").fill("noch-ein-passwort-9");
  await page.getByRole("button", { name: "Passwort speichern" }).click();
  await expect(
    page.getByText("Das aktuelle Passwort stimmt nicht."),
  ).toBeVisible();
  await page.getByLabel("Aktuelles Passwort").fill("test-passwort-123");
  await page.getByRole("button", { name: "Passwort speichern" }).click();
  await expect(page.getByText("Passwort geändert.")).toBeVisible();

  await page
    .getByRole("button", { name: "Auf allen Geräten abmelden" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Überall abmelden" })
    .click();
  await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
  // Auch die Sitzung des anderen Geräts lässt sich nicht mehr erneuern.
  await expect
    .poll(async () => !!(await other.auth.refreshSession()).error)
    .toBe(true);
});

test("Das Fehlerprotokoll bleibt auf dem Gerät", async ({ page }) => {
  await page.goto("/");
  await signIn(page, await createAccount("Lou"));
  await page.goto("/einstellungen");
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("Probefehler");
    });
  });
  await page.getByRole("button", { name: "Protokoll anzeigen" }).click();
  await expect(page.getByLabel("Protokoll", { exact: true })).toHaveValue(
    /Probefehler/,
  );
  await page.getByRole("button", { name: "Protokoll leeren" }).click();
  await expect(page.getByText("Keine Fehler festgehalten.")).toBeVisible();
});

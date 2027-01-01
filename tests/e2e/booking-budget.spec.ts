import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  openFromMore,
  signIn,
  useBlankMap,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const save = async (page: Page, name: string) => {
  await dialog(page).getByRole("button", { name }).click();
  await expect(dialog(page)).toBeHidden();
};

test("Gebuchtes zählt im Budget und nach der Zahlung nicht doppelt", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount("Toni"));

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Überfahrt");
  await save(page, "Reise anlegen");
  await expect(
    page.getByRole("heading", { level: 1, name: "Überfahrt" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await openFromMore(page, "Buchungen");
  await page.getByRole("button", { name: "Neue Buchung" }).click();
  await dialog(page).getByLabel("Bezeichnung").fill("Nordfähre");
  await dialog(page).getByLabel("Art").selectOption("ferry");
  await dialog(page).getByLabel("Status").selectOption("confirmed");
  await dialog(page).getByLabel("Preis").fill("500");
  await dialog(page).getByLabel("Link").fill("javascript:alert(1)");
  await dialog(page).getByRole("button", { name: "Buchung speichern" }).click();
  await expect(dialog(page)).toContainText("Internetadresse");
  await dialog(page).getByLabel("Link").fill("beispiel.de/faehre");
  await save(page, "Buchung speichern");
  await expect(page.getByRole("link", { name: "beispiel.de" })).toHaveAttribute(
    "href",
    "https://beispiel.de/faehre",
  );

  await openFromMore(page, "Budget");
  const booked = page.getByRole("region", { name: "Gebucht" });
  await expect(booked).toContainText("500,00 €");
  await expect(page.getByRole("region", { name: "Kalkulation" })).toContainText(
    "500,00 €",
  );
  await expectNoSideScroll(page);

  await booked
    .getByRole("button", { name: "Nordfähre als bezahlt eintragen" })
    .click();
  await expect(dialog(page).getByLabel("Betrag")).toHaveValue("500");
  await dialog(page).getByLabel("Betrag").fill("100");
  await save(page, "Ausgabe speichern");
  await expect(booked).toContainText("400,00 €");

  // Beim Bearbeiten bleibt die Verknüpfung.
  await page.getByRole("button", { name: "Nordfähre bearbeiten" }).click();
  await dialog(page).getByLabel("Betrag").fill("500");
  await save(page, "Änderungen speichern");
  await expect(booked).toBeHidden();

  // Vom Server gelesen steht dasselbe.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Nordfähre bearbeiten" }),
  ).toBeVisible();
  await expect(booked).toBeHidden();

  await page.goto(tripUrl);
  await expect(page.getByText("500,00 € ausgegeben")).toBeVisible();
  await expect(page.getByText(/€ gebucht/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

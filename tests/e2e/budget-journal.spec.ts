import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

test("Ausgaben und Journal, auch ohne Verbindung", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const email = await createAccount("Mika");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Kassensturz");
  await dialog(page).getByLabel("Budget").fill("500");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  // Die Startseite zeigt die neue Reise schon vor dem Wechsel auf ihre Seite.
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Kassensturz" }),
  ).toBeVisible();
  const tripId = page.url().split("/").pop()!;

  await page.getByRole("link", { name: "Budget", exact: true }).click();
  await page.getByRole("button", { name: "Neue Ausgabe" }).click();
  await dialog(page).getByLabel("Betrag").fill("100");
  await dialog(page).getByLabel("Währung", { exact: true }).fill("CHF");
  await dialog(page).getByLabel("Kurs in EUR").fill("1,05");
  await dialog(page).getByLabel("Wofür").fill("Tanken");
  await dialog(page).getByRole("button", { name: "Ausgabe speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("395,00 €")).toBeVisible();
  await expect(page.getByText("105,00 € (100,00 CHF)")).toBeVisible();

  // Ohne eigenen Kurs holt die App ihn. Die Zentralbank wird hier nicht befragt.
  await page.route("**/api/rates?*", (route) =>
    route.fulfill({ json: { data: { rate: 0.1, date: "2026-01-05" } } }),
  );
  await page.getByRole("button", { name: "Neue Ausgabe" }).click();
  await dialog(page).getByLabel("Betrag").fill("50");
  await dialog(page).getByLabel("Währung", { exact: true }).fill("NOK");
  await dialog(page).getByLabel("Wofür").fill("Maut");
  await dialog(page).getByRole("button", { name: "Ausgabe speichern" }).click();
  await expect(page.getByText("5,00 € (50,00 NOK)")).toBeVisible();
  await page.getByRole("button", { name: "Maut löschen" }).click();
  await dialog(page).getByRole("button", { name: "Ausgabe löschen" }).click();
  await expect(page.getByText("395,00 €")).toBeVisible();
  await expectNoSideScroll(page);

  await context.setOffline(true);
  await page.getByRole("button", { name: "Tanken bearbeiten" }).click();
  await dialog(page).getByLabel("Betrag").fill("200");
  await dialog(page)
    .getByRole("button", { name: "Änderungen speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("290,00 €")).toBeVisible();

  await page.getByRole("button", { name: "Neue Ausgabe" }).click();
  await dialog(page).getByLabel("Betrag").fill("12,50");
  await dialog(page).getByLabel("Wofür").fill("Andenken");
  await dialog(page).getByLabel("Sichtbar für").selectOption("private");
  await dialog(page).getByRole("button", { name: "Ausgabe speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Nur für dich.")).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/warte[nt] auf die Übertragung/)).toBeHidden({
    timeout: 15_000,
  });

  await page.getByRole("link", { name: "Journal", exact: true }).click();
  await page.getByRole("button", { name: "Neuer Eintrag" }).click();
  await dialog(page).getByLabel("Text").fill("Erster Abend am Wasser.");
  await dialog(page).getByLabel("Standort").fill("47.1, 8.2");
  await dialog(page).getByRole("button", { name: "Eintrag speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Erster Abend am Wasser.")).toBeVisible();
  await expect(page.getByText("47.10000, 8.20000")).toBeVisible();
  await expectNoSideScroll(page);

  // Was auf dem Server angekommen ist.
  const server = await clientFor(email);
  await expect(async () => {
    const expenses = await server
      .from("expenses")
      .select("amount, visibility, expense_shares(amount, deleted_at)")
      .eq("trip_id", tripId)
      // Die wieder gelöschte Ausgabe steht nur noch als Löschmarke da.
      .is("deleted_at", null)
      .order("amount", { ascending: false });
    expect(expenses.data).toEqual([
      {
        amount: 200,
        visibility: "shared",
        expense_shares: [{ amount: 200, deleted_at: null }],
      },
      { amount: 12.5, visibility: "private", expense_shares: [] },
    ]);
    const journal = await server
      .from("journal_entries")
      .select("body, visibility")
      .eq("trip_id", tripId);
    expect(journal.data).toEqual([
      { body: "Erster Abend am Wasser.", visibility: "private" },
    ]);
  }).toPass();
  expect(errors).toEqual([]);
});

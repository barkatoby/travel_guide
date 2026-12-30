import { expect, test, type Page } from "@playwright/test";
import {
  addMember,
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

test("Kosten teilen, abrechnen und mit dem Plan vergleichen", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  const email = await createAccount("Mika");
  const other = await createAccount("Robin");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Halbe-Halbe");
  await dialog(page).getByLabel("Beginn").fill("2031-06-01");
  await dialog(page).getByLabel("Ende").fill("2031-06-07");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Halbe-Halbe" }),
  ).toBeVisible();
  const tripId = page.url().split("/").pop()!;
  await addMember(tripId, email, other);
  await page.reload();
  await page.getByRole("link", { name: "Budget", exact: true }).click();

  // Plan je Kategorie; 2500 € für zwei in einer Woche ist teuer.
  await page
    .getByRole("button", { name: "Budget je Kategorie planen" })
    .click();
  await dialog(page).getByLabel("Kraftstoff").fill("400");
  await dialog(page).getByLabel("Unterkünfte").fill("2100");
  await dialog(page).getByRole("button", { name: "Plan speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  const plan = page.getByRole("region", { name: "Kalkulation" });
  await expect(plan.getByText("1.250,00 €")).toBeVisible();
  await expect(plan.getByText(/gilt als teuer/)).toBeVisible();

  // 600 NOK zu 70 und 30 Prozent.
  await page.getByRole("button", { name: "Neue Ausgabe" }).click();
  await dialog(page).getByLabel("Betrag").fill("600");
  await dialog(page).getByLabel("Währung", { exact: true }).fill("NOK");
  await dialog(page).getByLabel("Kurs in EUR").fill("0,1");
  await dialog(page).getByLabel("Kategorie").selectOption("fuel");
  await dialog(page).getByLabel("Wofür").fill("Tanken");
  await dialog(page).getByLabel("Aufteilung").selectOption("percent");
  await dialog(page).getByLabel("Mika").fill("70");
  await dialog(page).getByLabel("Robin").fill("20");
  await dialog(page).getByRole("button", { name: "Ausgabe speichern" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("100");
  await dialog(page).getByLabel("Robin").fill("30");
  await dialog(page).getByRole("button", { name: "Ausgabe speichern" }).click();
  await expect(dialog(page)).toBeHidden();

  const settlement = page.getByRole("region", { name: "Abrechnung" });
  await expect(settlement).toContainText("Robin schuldet Mika 18,00 €");
  await expect(plan.getByRole("row", { name: /Kraftstoff/ })).toContainText(
    "-340,00 €",
  );

  // Beim Bearbeiten stehen die Prozente wieder da.
  await page.getByRole("button", { name: "Tanken bearbeiten" }).click();
  await expect(dialog(page).getByLabel("Robin")).toHaveValue("30");
  await dialog(page).getByLabel("Aufteilung").selectOption("amount");
  await dialog(page).getByLabel("Mika").fill("400");
  await dialog(page).getByLabel("Robin").fill("200");
  await dialog(page)
    .getByRole("button", { name: "Änderungen speichern" })
    .click();
  await expect(dialog(page)).toBeHidden();
  await expect(settlement).toContainText("Robin schuldet Mika 20,00 €");
  await expectNoSideScroll(page);

  // Teilweise zurückzahlen, dann den Rest.
  await page.getByRole("button", { name: "Robin an Mika bezahlt" }).click();
  await dialog(page).getByLabel("Betrag").fill("5");
  await dialog(page)
    .getByRole("button", { name: "Rückzahlung speichern" })
    .click();
  await expect(settlement).toContainText("Robin schuldet Mika 15,00 €");
  await page.getByRole("button", { name: "Robin an Mika bezahlt" }).click();
  await dialog(page)
    .getByRole("button", { name: "Rückzahlung speichern" })
    .click();
  await expect(settlement).toContainText("Alles ausgeglichen.");
  // Die Rückzahlungen sind keine Reisekosten.
  await expect(plan.getByRole("row", { name: /Summe/ })).toContainText(
    "60,00 €",
  );
  await expectNoSideScroll(page);

  // In den Übersichten steht keine Schuld.
  await page.getByRole("link", { name: "Überblick", exact: true }).click();
  await expect(page.getByText("60,00 € ausgegeben")).toBeVisible();
  await expect(page.getByText(/schuldet/)).toHaveCount(0);

  const server = await clientFor(email);
  await expect(async () => {
    const rows = await server
      .from("expenses")
      .select("amount, is_repayment")
      .eq("trip_id", tripId)
      .order("amount", { ascending: false });
    expect(rows.data).toEqual([
      { amount: 600, is_repayment: false },
      { amount: 15, is_repayment: true },
      { amount: 5, is_repayment: true },
    ]);
  }).toPass();
  expect(errors).toEqual([]);
});

import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
} from "./helpers";

const example = JSON.parse(
  readFileSync("tests/fixtures/plan-example.json", "utf8"),
);

const choose = (page: Page, label: string, plan: unknown) =>
  page.getByLabel(label).setInputFiles({
    name: "plan.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(plan)),
  });

test("Reise importieren und später nur mit Zustimmung ändern", async ({
  page,
}) => {
  await useBlankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount("Kim"));
  await page.getByRole("link", { name: "Reisen", exact: true }).click();

  await choose(page, "Reise importieren", example);
  await page.getByLabel("Erster Tag der Datei").fill("2031-05-01");
  await page.getByRole("button", { name: "Vorschau zeigen" }).click();
  await expect(
    page.getByLabel("Ort: Beispielplatz am See", { exact: true }),
  ).toBeChecked();
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Beispielreise" }),
  ).toBeVisible();
  await expect(page.getByText("Erste Etappe")).toBeVisible();

  const changed = structuredClone(example);
  changed.days[0].title = "Neuer Titel";
  await choose(page, "Plan importieren", changed);
  const title = page.getByLabel("2031-05-01: Titel");
  await expect(title).not.toBeChecked();
  await expect(page.getByText("Vorher: Erste Etappe")).toBeVisible();
  await expect(page.getByRole("button", { name: "Übernehmen" })).toBeDisabled();
  await title.check();
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByText("Neuer Titel")).toBeVisible();
});

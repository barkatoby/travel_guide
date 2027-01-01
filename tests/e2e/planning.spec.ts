import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  openFromMore,
  editDays,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

async function createTrip(page: Page, name: string) {
  await openFromMore(page, "Alle Reisen");
  await expect(
    page.getByRole("heading", { name: "Meine Reisen" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-03");
  await dialog(page).getByLabel("Budget").fill("1500,50");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function createPlace(page: Page, name: string, coordinates = "") {
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await dialog(page).getByLabel("Koordinaten").fill(coordinates);
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(
    page.getByRole("link", { name: new RegExp(name) }),
  ).toBeVisible();
}

async function invite(page: Page, role: "editor" | "viewer") {
  await page.getByRole("button", { name: "Jemanden einladen" }).click();
  await dialog(page).getByLabel("Rolle").selectOption(role);
  await dialog(page).getByRole("button", { name: "Link erzeugen" }).click();
  // Erst nach dem Schließen steht der neue Link im Feld.
  await expect(dialog(page)).toBeHidden();
  return page.getByLabel("Einladungslink").inputValue();
}

test("Reise planen, teilen und mit Rollen nutzen", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await signIn(page, await createAccount("Alex"));
  await expectNoSideScroll(page);

  await createTrip(page, "Testreise Küste");
  await expectNoSideScroll(page);
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  // Orte anlegen und filtern.
  await page.goto(`${tripUrl}/orte`);
  await createPlace(page, "Leuchtturm", "54.1, 8.9");
  await createPlace(page, "Alter Hafen");
  await page.getByLabel("Suche").fill("hafen");
  await expect(page.getByText("1 von 2 Orten")).toBeVisible();
  await page.getByLabel("Suche").fill("");
  await page
    .getByLabel("Planungsstatus von Leuchtturm")
    .selectOption("planned");
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByLabel("Planung", { exact: true }).selectOption("planned");
  await expect(page.getByText("1 von 2 Orten")).toBeVisible();
  await expectNoSideScroll(page);

  // Detailseite mit privater Notiz und Quelle.
  await page.getByRole("link", { name: /Leuchtturm/ }).click();
  await expect(page.getByText("54.10000, 8.90000")).toBeVisible();
  await page.getByLabel("Private Notiz").fill("Nur für Alex");
  await page.getByLabel("Favorit", { exact: true }).check();
  await page.getByRole("button", { name: "Meine Angaben speichern" }).click();
  await expect(page.getByText("Gespeichert.")).toBeVisible();
  await page.getByRole("button", { name: "Quelle hinzufügen" }).click();
  await dialog(page)
    .getByLabel("Adresse der Seite")
    .fill("https://example.com");
  await dialog(page).getByRole("button", { name: "Quelle speichern" }).click();
  await expect(page.getByText(/Abgerufen am/)).toBeVisible();
  await expectNoSideScroll(page);
  const placeUrl = page.url();

  // Tagesplanung.
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "3 Reisetage anlegen" }).click();
  await editDays(page);
  await expect(page.getByRole("heading", { name: "Tag 3" })).toBeVisible();
  const add = page.getByLabel("Zwischenstopp zu Tag 1 hinzufügen");
  await add.selectOption({ label: "Leuchtturm" });
  await add.selectOption({ label: "Alter Hafen" });
  const stops = page.getByRole("list", { name: "Ablauf Tag 1" });
  await expect(stops).toContainText(/Leuchtturm[\s\S]*Alter Hafen/);
  await page.getByRole("button", { name: "Alter Hafen früher" }).click();
  await expect(stops).toContainText(/Alter Hafen[\s\S]*Leuchtturm/);
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Überschrift").fill("Ankommen");
  await dialog(page)
    .getByLabel("Übernachtung")
    .selectOption({ label: "Alter Hafen" });
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();
  await expect(
    page.getByRole("heading", { name: "Tag 1: Ankommen" }),
  ).toBeVisible();
  await page.reload();
  await expect(stops).toContainText(
    /Alter Hafen[\s\S]*Leuchtturm[\s\S]*Übernachtung: Alter Hafen/,
  );
  await expectNoSideScroll(page);

  // Viewer und Editor einladen.
  await page.goto(tripUrl);
  const viewerLink = await invite(page, "viewer");
  const editorLink = await invite(page, "editor");

  const viewerContext = await browser.newContext(test.info().project.use);
  const viewer = await viewerContext.newPage();
  await viewer.goto(viewerLink);
  await signIn(viewer, await createAccount("Vera"));
  await viewer.getByRole("button", { name: "Einladung annehmen" }).click();
  await expect(viewer.getByText(/Deine Rolle: Viewer/)).toBeVisible();
  await expect(
    viewer.getByRole("button", { name: "Reise bearbeiten" }),
  ).toBeHidden();
  await expect(
    viewer.getByRole("button", { name: "Jemanden einladen" }),
  ).toBeHidden();
  await viewer.goto(`${tripUrl}/planung`);
  await expect(
    viewer.getByRole("heading", { name: "Tag 1: Ankommen" }),
  ).toBeVisible();
  await expect(viewer.getByRole("button", { name: /Tag/ })).toHaveCount(0);
  await viewer.goto(placeUrl);
  await expect(
    viewer.getByRole("heading", { level: 1, name: "Leuchtturm" }),
  ).toBeVisible();
  await expect(viewer.getByLabel("Private Notiz")).toHaveValue("");
  await expect(viewer.getByRole("button", { name: "Bearbeiten" })).toBeHidden();

  // Ein benutzter Link gilt nicht noch einmal.
  const editorContext = await browser.newContext(test.info().project.use);
  const editor = await editorContext.newPage();
  await editor.goto(viewerLink);
  await signIn(editor, await createAccount("Eli"));
  await editor.getByRole("button", { name: "Einladung annehmen" }).click();
  await expect(editor.getByRole("alert").first()).toContainText("Einladung");

  await editor.goto("/reisen");
  await editor.goto(editorLink);
  await editor.getByRole("button", { name: "Einladung annehmen" }).click();
  await expect(editor.getByText(/Deine Rolle: Editor/)).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Reise bearbeiten" }),
  ).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Reise löschen" }),
  ).toBeHidden();

  await viewerContext.close();
  await editorContext.close();
  expect(errors).toEqual([]);
});

test("Stopps ziehen, auch auf einen anderen Tag", async ({ page }) => {
  await page.goto("/");
  await signIn(page, await createAccount("Kim"));
  await createTrip(page, "Testreise Ziehen");
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  for (const name of ["Erster", "Zweiter", "Dritter"]) {
    await createPlace(page, name);
  }
  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "3 Reisetage anlegen" }).click();
  await editDays(page);
  for (const name of ["Erster", "Zweiter", "Dritter"]) {
    await page
      .getByLabel("Zwischenstopp zu Tag 1 hinzufügen")
      .selectOption({ label: name });
    await expect(
      page.getByRole("button", { name: `${name} ziehen` }),
    ).toBeVisible();
  }

  const stops = (day: number) =>
    page
      .getByRole("list", { name: `Ablauf Tag ${day}` })
      .locator("[data-stop]");
  /** Zieht den Stopp an eine Stelle in `into`, `dy` unter dessen Oberkante. */
  async function drag(name: string, into: Locator, dy: number) {
    const handle = page.getByRole("button", { name: `${name} ziehen` });
    // Erst messen, wenn gespeichert ist und nichts mehr nachrutscht.
    await expect(handle).toBeEnabled();
    await handle.scrollIntoViewIfNeeded();
    const from = (await handle.boundingBox())!;
    const to = (await into.boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + 40, to.y + dy, { steps: 8 });
    await page.mouse.up();
  }
  // Beide Ziele müssen im Fenster liegen, sonst zielt die Maus ins Leere.
  await page.setViewportSize({
    width: page.viewportSize()!.width,
    height: 1600,
  });
  await drag("Dritter", stops(1).first(), 2);
  await expect(stops(1)).toHaveText([/Dritter/, /Erster/, /Zweiter/]);

  await drag("Erster", page.getByRole("list", { name: "Ablauf Tag 2" }), 20);
  await expect(stops(2)).toHaveText([/Erster/]);
  await expect(stops(1)).toHaveText([/Dritter/, /Zweiter/]);

  await page.reload();
  await expect(stops(2)).toHaveText([/Erster/]);
  await expectNoSideScroll(page);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Testreise Ziehen" }),
  ).toBeVisible();
});

test("Fremde sehen nichts, Eingaben werden geprüft", async ({ page }) => {
  await page.goto("/");
  await signIn(page, await createAccount("Fremd"));
  await page.goto("/reisen/00000000-0000-4000-8000-000000000000");
  await expect(
    page.getByRole("heading", { name: "Reise nicht gefunden" }),
  ).toBeVisible();

  await page.goto("/reisen");
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill(" ");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText("Bitte ausfüllen.");
  await page.keyboard.press("Escape");

  await openFromMore(page, "Einstellungen");
  await page.getByRole("button", { name: "Abmelden", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
});

import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  openFromMore,
  editDays,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const save = async (page: Page, name: string) => {
  await dialog(page).getByRole("button", { name }).click();
  await expect(dialog(page)).toBeHidden();
};
const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });
const day = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { level: 2, name });

/** Ein erfundenes Bild, im Browser gezeichnet. */
async function picture(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1200;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#1d5a5e";
    context.fillRect(0, 0, 2400, 1200);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return {
    name: "bild.png",
    mimeType: "image/png",
    buffer: Buffer.from(base64, "base64"),
  };
}

const loaded = (page: Page, alt: RegExp) =>
  expect
    .poll(() =>
      page
        .getByRole("img", { name: alt })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1600);

async function changeDay(page: Page, number: number, change: string) {
  await page.getByRole("button", { name: `Tag ${number} umstellen` }).click();
  await dialog(page)
    .getByLabel("Was soll passieren?")
    .selectOption({ label: change });
  await save(page, "Umstellen");
}

test("Tage umstellen, Regionen, Duplizieren und Fotos", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  const email = await createAccount("Robin");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Rundfahrt");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-02");
  await dialog(page).getByLabel("Regionen").fill("Seenland, Hochland");
  await save(page, "Reise anlegen");
  await expect(title(page, "Rundfahrt")).toBeVisible();
  await expect(page.getByText("Hochland, Seenland")).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  await page.goto(`${tripUrl}/orte`);
  for (const name of ["Mole", "Turm"]) {
    await page.getByRole("button", { name: "Neuer Ort" }).click();
    await dialog(page).getByLabel("Name").fill(name);
    await save(page, "Ort speichern");
  }

  // Region und Foto an einem Ort.
  await page.getByRole("link", { name: /Mole/ }).click();
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await dialog(page).getByLabel("Region").fill("Seenland");
  await save(page, "Änderungen speichern");
  await expect(
    page.getByRole("definition").filter({ hasText: "Seenland" }),
  ).toBeVisible();
  await page.getByLabel("Fotos hinzufügen").setInputFiles(await picture(page));
  await loaded(page, /Foto 1 von Mole/);
  await expectNoSideScroll(page);
  await page.reload();
  await loaded(page, /Foto 1 von Mole/);
  await page.getByRole("button", { name: "Foto 1 entfernen" }).click();
  await save(page, "Foto löschen");
  await expect(page.getByRole("img", { name: /von Mole/ })).toBeHidden();

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "2 Reisetage anlegen" }).click();
  await editDays(page);
  const add = page.getByLabel("Zwischenstopp zu Tag 1 hinzufügen");
  await add.selectOption({ label: "Mole" });
  await add.selectOption({ label: "Turm" });
  const list = (n: number) =>
    page.getByRole("list", { name: `Ablauf Tag ${n}` });
  await expect(list(1)).toContainText("Turm");

  // Umstellen geht auch ohne Verbindung.
  await context.setOffline(true);
  await changeDay(page, 1, "Ab Turm einen neuen Tag beginnen");
  await expect(list(2)).toContainText("Turm");
  await expect(list(1)).not.toContainText("Turm");
  await expect(day(page, /^Tag 3/)).toBeVisible();
  await changeDay(page, 2, "Einen Tag früher");
  await expect(list(1)).toContainText("Turm");
  await changeDay(page, 1, "Mit Tag 2 zusammenführen");
  await expect(list(1)).toContainText("Mole");
  await expect(day(page, /^Tag 3/)).toBeHidden();
  await changeDay(page, 1, "Leeren Tag davor einfügen");
  await expect(list(2)).toContainText("Mole");
  await expectNoSideScroll(page);
  await context.setOffline(false);
  await expect(page.getByText(/warte[nt] auf die Übertragung/)).toBeHidden({
    timeout: 15_000,
  });

  // Titelbild.
  await page.goto(tripUrl);
  await page.getByLabel("Titelbild wählen").setInputFiles(await picture(page));
  await loaded(page, /Titelbild von Rundfahrt/);
  await expectNoSideScroll(page);

  // Foto im Journal, ohne Verbindung vorgemerkt.
  await openFromMore(page, "Journal");
  await expect(page.getByText("Noch keine Einträge.")).toBeVisible();
  const image = await picture(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Neuer Eintrag" }).click();
  await dialog(page).getByLabel("Text").fill("Bild vom Ufer.");
  await dialog(page).getByLabel("Fotos").setInputFiles(image);
  await save(page, "Eintrag speichern");
  await loaded(page, /Foto 1 zum Eintrag/);
  await page.reload();
  await loaded(page, /Foto 1 zum Eintrag/);

  const server = await clientFor(email);
  const uploaded = async () => {
    const { data } = await server
      .from("media")
      .select("upload_status, journal_entry_id")
      .is("deleted_at", null)
      .not("journal_entry_id", "is", null);
    return data?.map((m) => m.upload_status);
  };
  await context.setOffline(false);
  await expect.poll(uploaded, { timeout: 20_000 }).toEqual(["uploaded"]);
  const stored = await server
    .from("media")
    .select("storage_path")
    .is("deleted_at", null);
  for (const { storage_path } of stored.data!) {
    const file = await server.storage.from("media").download(storage_path);
    expect(file.data?.type).toBe("image/jpeg");
  }

  // Löschen entfernt auch die Datei.
  const { data: photo } = await server
    .from("media")
    .select("storage_path")
    .not("journal_entry_id", "is", null)
    .single();
  await page.getByRole("button", { name: /^Foto 1 .*entfernen$/ }).click();
  await save(page, "Foto löschen");
  await expect
    .poll(
      async () =>
        (await server.storage.from("media").download(photo!.storage_path)).data,
      { timeout: 15_000 },
    )
    .toBeNull();

  // Duplizieren mit neuem Beginn.
  await page.goto(tripUrl);
  await page.getByRole("button", { name: "Duplizieren" }).click();
  await dialog(page).getByLabel("Neuer Beginn").fill("2032-06-10");
  await save(page, "Kopie anlegen");
  await expect(title(page, "Rundfahrt (Kopie)")).toBeVisible();
  await expect(
    page.getByText("Hochland, Seenland").filter({ visible: true }),
  ).toBeVisible();
  await page
    .getByRole("list", { name: "Bereiche der Reise" })
    .getByRole("link", { name: "Tagesplan" })
    .click();
  await editDays(page);
  await expect(list(2)).toContainText("Mole");
  await expect(page.getByText("Donnerstag, 10. Juni")).toBeVisible();
  expect(errors).toEqual([]);
});

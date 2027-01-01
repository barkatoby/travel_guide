import { expect, test, type Page } from "@playwright/test";
import {
  clientFor,
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap,
  openFromMore,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const save = async (page: Page, name: string) => {
  await dialog(page).getByRole("button", { name }).click();
  await expect(dialog(page)).toBeHidden();
};

const GPX = `<?xml version="1.0"?><gpx><trk><trkseg>
<trkpt lat="47.00" lon="8.00"><ele>400</ele></trkpt>
<trkpt lat="47.01" lon="8.01"><ele>520</ele></trkpt>
<trkpt lat="47.02" lon="8.02"><ele>480</ele></trkpt>
</trkseg></trk></gpx>`;

test("Aktivität mit GPX, Buchung und Stellplatz, auch ohne Verbindung", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBlankMap(page);
  await page.goto("/");
  const email = await createAccount("Jona");
  await signIn(page, email);

  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Bergwoche");
  await save(page, "Reise anlegen");
  await expect(
    page.getByRole("heading", { level: 1, name: "Bergwoche" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  const tripId = tripUrl.split("/").pop()!;

  await page.goto(`${tripUrl}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Talwiese");
  await dialog(page)
    .getByLabel("Kategorie")
    .selectOption({ label: "Camping und Stellplatz" });
  await save(page, "Ort speichern");

  await page.goto(`${tripUrl}/aktivitaeten`);
  await expect(page.getByText("Noch keine Aktivitäten.")).toBeVisible();
  await context.setOffline(true);

  await page.getByRole("button", { name: "Neue Aktivität" }).click();
  await dialog(page).getByLabel("Name").fill("Gratweg");
  await dialog(page)
    .getByLabel("GPX-Datei")
    .setInputFiles({
      name: "weg.gpx",
      mimeType: "application/gpx+xml",
      buffer: Buffer.from(GPX),
    });
  await expect(dialog(page)).toContainText("120 Hm aufwärts");
  await save(page, "Aktivität speichern");
  await expect(page.getByText("120 Hm aufwärts, 40 Hm abwärts")).toBeVisible();
  await expect(page.getByText("Importierte Strecken")).toBeVisible();
  await expect(page.getByText("Höhenprofil: 400 m bis 520 m")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "GPX-Datei herunterladen" }).click();
  expect((await download).suggestedFilename()).toBe("Gratweg.gpx");
  await expectNoSideScroll(page);

  await openFromMore(page, "Buchungen");
  await page.getByRole("button", { name: "Neue Buchung" }).click();
  await dialog(page).getByLabel("Bezeichnung").fill("Hütte am Pass");
  await dialog(page).getByLabel("Preis").fill("89,50");
  await dialog(page).getByLabel("Status").selectOption("confirmed");
  await dialog(page).getByLabel("Beginn").fill("2031-07-01T17:00");
  await save(page, "Buchung speichern");
  await expect(page.getByText("89,50 €")).toBeVisible();
  await expectNoSideScroll(page);

  await context.setOffline(false);
  await page.goto("/orte");
  await page.getByRole("link", { name: /Talwiese/ }).click();
  await page.getByRole("button", { name: "Angaben erfassen" }).click();
  await dialog(page).getByLabel("Strom").selectOption("yes");
  await dialog(page).getByLabel("WLAN").selectOption("no");
  await dialog(page).getByLabel("Max. Höhe (m)").fill("3,2");
  await save(page, "Angaben speichern");
  await expect(page.getByText("Höhe 3,2 m")).toBeVisible();
  await expectNoSideScroll(page);

  const server = await clientFor(email);
  await expect(async () => {
    const activity = await server
      .from("activities")
      .select("title, ascent_m, descent_m")
      .eq("trip_id", tripId);
    expect(activity.data).toEqual([
      { title: "Gratweg", ascent_m: 120, descent_m: 40 },
    ]);
    const routes = await server
      .from("routes")
      .select("calculation_source")
      .eq("trip_id", tripId);
    expect(routes.data).toEqual([{ calculation_source: "GPX: Gratweg" }]);
    const bookings = await server
      .from("bookings")
      .select("price, currency, status")
      .eq("trip_id", tripId);
    expect(bookings.data).toEqual([
      { price: 89.5, currency: "EUR", status: "confirmed" },
    ]);
    const stays = await server
      .from("accommodations")
      .select("amenities, max_height_m, places!inner(name)")
      .eq("places.name", "Talwiese");
    expect(stays.data).toMatchObject([
      { amenities: { power: true, wifi: false }, max_height_m: 3.2 },
    ]);
  }).toPass();
  expect(errors).toEqual([]);
});

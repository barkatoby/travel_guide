import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  signIn,
  useBlankMap as blankMap,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

const hit = (name: string, id: number) => ({
  name,
  coordinates: { lat: 47 + id / 1000, lng: 8 },
  address: `Testweg ${id}`,
  countryCode: "CH",
  website: "",
  openingHours: null,
  sourceUrl: `https://www.openstreetmap.org/node/${id}`,
  distanceM: id * 111,
});

async function newTrip(page: Page, name: string) {
  await blankMap(page);
  await page.goto("/");
  await signIn(page, await createAccount(name));
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill(`${name} Tour`);
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: `${name} Tour` }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();
  await page.goto(`${tripUrl}/orte`);
  return tripUrl;
}

test("Orte in der Nähe finden und vormerken", async ({ page, context }) => {
  await page.route("**/api/geocode**", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            name: "Testdorf",
            address: "Testdorf",
            coordinates: { lat: 47, lng: 8 },
            countryCode: "CH",
          },
        ],
      },
    }),
  );
  await page.route("**/api/places/search**", (route) =>
    route.fulfill({
      json: {
        data: {
          hits: [hit("Wiesenplatz", 1), hit("Waldplatz", 2)],
          truncated: false,
        },
      },
    }),
  );
  await newTrip(page, "Sami");

  await page.getByRole("button", { name: "Orte in der Nähe finden" }).click();
  await page.getByLabel("Adresse oder Ort").fill("Testdorf");
  await page.getByRole("button", { name: "Adresse finden" }).click();
  await page
    .getByRole("list", { name: "Adressen" })
    .getByRole("button", { name: "Testdorf" })
    .click();
  await page.getByRole("button", { name: "Suchen", exact: true }).click();

  const results = page.getByRole("list", { name: "Treffer in der Nähe" });
  const first = results
    .getByRole("listitem")
    .filter({ hasText: "Wiesenplatz" });
  await expect(page.getByText("Ob Übernachten erlaubt ist")).toBeVisible();
  await first.getByRole("button", { name: "Vormerken" }).dblclick();
  await expect(first.getByText("Schon vorgemerkt")).toBeVisible();
  await expect(page.getByText("1 von 1 Orten")).toBeVisible();
  // Der gewählte Mittelpunkt bleibt, auch wenn jetzt ein Ort zur Wahl steht.
  await expect(page.getByLabel("Mittelpunkt")).toHaveValue("address");
  await expectNoSideScroll(page);

  await page.getByRole("link", { name: /Wiesenplatz/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Wiesenplatz" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Booking" })).toHaveAttribute(
    "href",
    "https://www.booking.com/searchresults.html?ss=Wiesenplatz",
  );
  await expect(
    page.getByRole("link", { name: "OpenStreetMap", exact: true }).first(),
  ).toBeVisible();

  await page.goBack();
  await context.setOffline(true);
  await expect(
    page.getByText("Die Suche braucht eine Verbindung."),
  ).toBeVisible();
});

const research = (name: string) => ({
  id: null,
  name,
  category: "camping",
  location: null,
  country_code: null,
  summary: `${name}: ruhig, aber nass.`,
  researched_at: "2031-01-15",
  confidence: "medium",
  sources: [
    {
      url: "https://example.org/bericht",
      publisher: "Beispielblog",
      retrieved_at: "2031-01-15",
      official: false,
    },
  ],
});

const jsonFile = (content: string) => ({
  name: "ergebnis.json",
  mimeType: "application/json",
  buffer: Buffer.from(content),
});

test("Recherche importieren, offline lesen und entfernen", async ({
  page,
  context,
}) => {
  await newTrip(page, "Noa");
  const input = page.getByLabel("Recherche importieren");

  await input.setInputFiles(jsonFile("kein json"));
  await expect(page.getByText("keine lesbare JSON-Datei")).toBeVisible();

  await input.setInputFiles(
    jsonFile(
      JSON.stringify({
        format: "travel-guide-research",
        version: 1,
        places: [research("Moorwiese"), research("Kiesbank")],
      }),
    ),
  );
  const preview = page.getByRole("list", { name: "Vorschau" });
  await expect(preview.getByRole("listitem")).toHaveCount(2);
  await expect(preview).toContainText("Neu");
  await preview.getByRole("checkbox", { name: /Kiesbank/ }).uncheck();
  await page.getByRole("button", { name: "1 Ort übernehmen" }).click();
  await expect(page.getByText("1 von 1 Orten")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Für Recherche exportieren" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Moorwiese", exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Datei laden" }).click();
  expect((await download).suggestedFilename()).toBe("recherche-anfrage.json");

  await page.getByRole("link", { name: /Moorwiese/ }).click();
  const assessment = page.getByRole("region", {
    name: "Einschätzung aus dem Netz",
  });
  await expect(assessment).toContainText("Moorwiese: ruhig, aber nass.");
  await expect(assessment).toContainText("Verlässlichkeit: mittel");
  await expect(
    assessment.getByRole("link", { name: "Beispielblog" }),
  ).toBeVisible();
  await expect(page.getByText("Noch keine Quelle angegeben.")).toBeVisible();
  await expectNoSideScroll(page);

  await context.setOffline(true);
  await page.getByRole("link", { name: "Noa Tour" }).click();
  await page.getByRole("link", { name: /Moorwiese/ }).click();
  await expect(assessment).toContainText("ruhig, aber nass");
  await assessment
    .getByRole("button", { name: "Einschätzung entfernen" })
    .click();
  await dialog(page).getByRole("button", { name: "Entfernen" }).click();
  await expect(assessment).toBeHidden();
});

test("Freistehplatz importieren und unter „Freistehen“ finden", async ({
  page,
}) => {
  await newTrip(page, "Wim");
  await page.getByLabel("Recherche importieren").setInputFiles(
    jsonFile(
      JSON.stringify({
        format: "travel-guide-research",
        version: 1,
        places: [
          { ...research("Uferwiese"), wild_spot: true, rating: 4 },
          { ...research("Zeltplatz"), rating: 5 },
        ],
      }),
    ),
  );
  await page.getByRole("button", { name: "2 Orte übernehmen" }).click();
  await expect(page.getByText("2 von 2 Orten")).toBeVisible();

  await page.goto(`${page.url().replace(/\/orte.*$/, "")}/sehenswuerdigkeiten`);
  await page.getByRole("button", { name: "Freistehen" }).click();
  const list = page.getByRole("list", { name: "Einträge" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Uferwiese");
  await expect(list).toContainText("Freistehplatz");
  await expectNoSideScroll(page);
  await list.getByRole("button").click();
  await expect(page.getByText("Uferwiese: ruhig, aber nass.")).toBeVisible();
});

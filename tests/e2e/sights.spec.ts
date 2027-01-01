import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  openFromMore,
  signIn,
  useBlankMap as blankMap,
} from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

const sight = {
  name: "Testfall",
  kind: "waterfall",
  coordinates: { lat: 47.01, lng: 8 },
  address: "Testweg 1",
  countryCode: "CH",
  website: "",
  openingHours: null,
  sourceUrl: "https://www.openstreetmap.org/node/7",
  wikidata: "Q7",
  wikipedia: "de:Testfall",
};

// Ein 1×1 großes Bild.
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==",
  "base64",
);

test("Sehenswürdigkeiten entlang der Strecke mit Foto und Karte", async ({
  page,
}) => {
  await blankMap(page);
  await page.route("**/api/places/along", (route) =>
    route.fulfill({ json: { data: { hits: [sight], failed: 0 } } }),
  );
  await page.route("https://www.wikidata.org/**", (route) =>
    route.fulfill({
      json: {
        claims: { P18: [{ mainsnak: { datavalue: { value: "Fall.png" } } }] },
      },
    }),
  );
  await page.route("https://commons.wikimedia.org/w/api.php**", (route) =>
    route.fulfill({
      json: {
        query: {
          pages: [
            {
              title: "File:Fall.png",
              imageinfo: [
                {
                  thumburl: "https://upload.wikimedia.org/fall.png",
                  descriptionurl:
                    "https://commons.wikimedia.org/wiki/File:Fall.png",
                  mime: "image/png",
                  extmetadata: {
                    Artist: { value: "Ada" },
                    LicenseShortName: { value: "CC0" },
                  },
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await page.route("https://upload.wikimedia.org/**", (route) =>
    route.fulfill({ body: pixel, contentType: "image/png" }),
  );

  await page.goto("/");
  await signIn(page, await createAccount("Sina"));
  await page.getByRole("button", { name: "Neue Reise" }).click();
  await dialog(page).getByLabel("Name").fill("Sina Tour");
  await dialog(page).getByLabel("Beginn").fill("2031-05-01");
  await dialog(page).getByLabel("Ende").fill("2031-05-01");
  await dialog(page).getByRole("button", { name: "Reise anlegen" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Sina Tour" }),
  ).toBeVisible();
  const tripUrl = page.url();

  // Ohne Stationen gibt es keine Strecke.
  await openFromMore(page, "Sehenswürdigkeiten");
  await expect(page.getByText("braucht ein Reisetag einen Ort")).toBeVisible();

  await page.goto(`${tripUrl}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Startplatz");
  await dialog(page).getByLabel("Koordinaten").fill("47.0, 8.0");
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(page.getByRole("link", { name: "Startplatz" })).toBeVisible();

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption({ label: "Startplatz" });
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.goto(`${tripUrl}/sehenswuerdigkeiten`);
  await page
    .getByRole("button", { name: "Entlang der Strecke suchen" })
    .click();
  const list = page.getByRole("list", { name: "Sehenswürdigkeiten" });
  const card = list.getByRole("listitem").filter({ hasText: "Testfall" });
  await expect(card).toContainText("Wasserfall");
  // Fotos laden erst in Sichtweite.
  await card.scrollIntoViewIfNeeded();
  await expect(card).toContainText("Luftlinie von der Strecke (Tag 1)");
  await expect(card.getByRole("img", { name: "Testfall" })).toBeVisible();
  await expect(card).toContainText("Ada · CC0");
  await expect(card.getByRole("link", { name: "Wikipedia" })).toHaveAttribute(
    "href",
    "https://de.wikipedia.org/wiki/Testfall",
  );
  await card.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expectNoSideScroll(page);

  await card.getByRole("button", { name: "Vormerken" }).click();
  await expect(card).toContainText("gespeichert");
  await expect(card.getByRole("link", { name: "Zum Ort" })).toBeVisible();
  await expect(list.getByRole("heading")).toHaveCount(1);
});

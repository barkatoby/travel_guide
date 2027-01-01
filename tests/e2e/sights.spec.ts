import { expect, test, type Page } from "@playwright/test";
import {
  createAccount,
  expectNoSideScroll,
  openFromMore,
  signIn,
  useBlankMap as blankMap,
  editDays,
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

test("Entdecken: filtern, Eintrag öffnen, bewerten und einplanen", async ({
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
  await expect(page).toHaveURL(/\/reisen\/[^/]+$/);
  const tripUrl = page.url();

  // Ohne Stationen gibt es keine Strecke.
  await openFromMore(page, "Entdecken");
  await expect(page.getByText("braucht ein Reisetag einen Ort")).toBeVisible();

  await page.goto(`${tripUrl}/orte`);
  await page.getByRole("button", { name: "Neuer Ort" }).click();
  await dialog(page).getByLabel("Name").fill("Startplatz");
  await dialog(page).getByLabel("Koordinaten").fill("47.0, 8.0");
  await dialog(page).getByRole("button", { name: "Ort speichern" }).click();
  await expect(page.getByRole("link", { name: "Startplatz" })).toBeVisible();

  await page.goto(`${tripUrl}/planung`);
  await page.getByRole("button", { name: "1 Reisetag anlegen" }).click();
  await editDays(page);
  // Erst wenn die Orte geladen sind, stehen sie auch im Dialog zur Wahl.
  await expect(
    page.getByLabel("Zwischenstopp zu Tag 1 hinzufügen"),
  ).toContainText("Startplatz");
  await page.getByRole("button", { name: "Tag 1 bearbeiten" }).click();
  await dialog(page).getByLabel("Start").selectOption({ label: "Startplatz" });
  await dialog(page).getByRole("button", { name: "Tag speichern" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.goto(`${tripUrl}/sehenswuerdigkeiten`);
  await page
    .getByRole("button", { name: "Sehenswertes an der Strecke suchen" })
    .click();
  const list = page.getByRole("list", { name: "Einträge" });
  const row = list.getByRole("listitem").filter({ hasText: "Testfall" });
  await expect(row).toContainText("Wasserfall");
  await expect(row).toContainText("zur Strecke");
  await expect(row).toContainText("noch nicht bewertet");
  // Links gibt es erst im Eintrag.
  await expect(page.getByRole("link", { name: "Wikipedia" })).toHaveCount(0);
  await expectNoSideScroll(page);

  // Kategorie- und Sternefilter.
  const kayak = page.getByRole("button", { name: "Kajak & Wasser" });
  await kayak.click();
  await expect(page.getByText("Nichts passt zu den Filtern.")).toBeVisible();
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.getByLabel("Bewertung").selectOption("4");
  await expect(page.getByText("Nichts passt zu den Filtern.")).toBeVisible();
  await page.getByLabel("Bewertung").selectOption("0");

  // Detailansicht mit Foto und Links, zurück über den Browser.
  await row.getByRole("button").click();
  await expect(page.getByRole("heading", { name: "Testfall" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Testfall" })).toBeVisible();
  await expect(page.getByText("Ada · CC0")).toBeVisible();
  await expect(page.getByRole("link", { name: "Wikipedia" })).toHaveAttribute(
    "href",
    "https://de.wikipedia.org/wiki/Testfall",
  );
  await page.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expectNoSideScroll(page);
  await page.goBack();
  await expect(row).toBeVisible();
  // Auch der Knopf der App führt vom Eintrag zur Liste.
  await row.getByRole("button").click();
  await page.getByRole("button", { name: "Zurück" }).click();
  await expect(row).toBeVisible();

  // Eigene Sterne speichern den Fund.
  await row.getByRole("button").click();
  await page.getByRole("button", { name: "4 von 5 Sternen vergeben" }).click();
  await expect(page.getByText("deine Wertung")).toBeVisible();
  await expect(page.getByRole("link", { name: "Zum Ort" })).toBeVisible();
  await page.getByRole("button", { name: "Zu Tag 1 hinzufügen" }).click();
  await expect(
    page.getByRole("button", { name: "Steht an Tag 1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zurück" }).click();
  await page.getByLabel("Bewertung").selectOption("4");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(row).toContainText("deine Wertung");
});

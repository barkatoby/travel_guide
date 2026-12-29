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
  await expect(
    page.getByRole("heading", { level: 1, name: `${name} Tour` }),
  ).toBeVisible();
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

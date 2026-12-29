import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-End-Tests gegen die lokale Supabase-Umgebung (`npx supabase start`)
 * und den Produktions-Build.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3000", locale: "de-DE" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      // iPhone-Maße in Chromium. Safari selbst ersetzt das nicht.
      name: "iphone",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});

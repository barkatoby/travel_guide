import { readdirSync } from "node:fs";
import { expect, it } from "vitest";

// Zwei Migrationen mit derselben Nummer: Supabase spielt nur eine ein.
it("jede Migration hat eine eigene Versionsnummer", () => {
  const versions = readdirSync("supabase/migrations").map(
    (name) => name.split("_")[0],
  );
  expect(new Set(versions).size).toBe(versions.length);
});

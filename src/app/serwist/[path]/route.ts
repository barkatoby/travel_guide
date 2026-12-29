import { createSerwistRoute } from "@serwist/turbopack";

// Ändert sich mit jedem Build, damit die Offline-Seite erneuert wird.
const revision = crypto.randomUUID();

export const { generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  additionalPrecacheEntries: [{ url: "/offline", revision }],
  useNativeEsbuild: true,
});

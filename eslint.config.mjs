import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

/**
 * Schichtregeln (docs/ARCHITECTURE.md): app > features > services > domain.
 * Eine Schicht darf nur Schichten importieren, die in der Kette rechts stehen.
 * components und lib sind gemeinsam genutzt und kennen keine Fachlogik.
 */
const forbidImports = (files, patterns, message) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: patterns, message }] },
    ],
  },
});

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  forbidImports(
    ["src/domain/**"],
    [
      "@/app/*",
      "@/features/*",
      "@/services/*",
      "@/components/*",
      "react",
      "react-dom",
      "next",
      "next/*",
    ],
    "domain enthält nur reine Fachregeln ohne Framework, UI oder Dienste.",
  ),
  forbidImports(
    ["src/services/**"],
    ["@/app/*", "@/features/*", "@/components/*"],
    "services dürfen weder UI noch Features kennen.",
  ),
  forbidImports(
    ["src/features/**"],
    ["@/app/*"],
    "features dürfen keine Routen importieren.",
  ),
  forbidImports(
    ["src/components/**", "src/lib/**"],
    ["@/app/*", "@/features/*", "@/services/*"],
    "Gemeinsame Bausteine dürfen keine Fachlogik importieren.",
  ),
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "public/maplibre/**",
  ]),
]);

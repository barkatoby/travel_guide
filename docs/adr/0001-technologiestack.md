# 0001: Technologiestack und Versionen

**Status:** angenommen, Dezember 2026

## Kontext

Auftrag 0 gibt den Stack vor: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, MapLibre GL JS, Supabase mit PostGIS, Dexie.js, Service Worker und Claude API. Offen waren Versionen und Zeitpunkt der Installation.

## Entscheidung

- Next.js 16 mit App Router und React 19, erzeugt mit `create-next-app`. Tailwind CSS 4 läuft über den Turbopack-Loader.
- TypeScript bleibt in der 5er-Reihe. Version 7 ist erschienen, aber `eslint-config-next` 16.5 unterstützt nur Versionen unter 6.1.
- shadcn/ui im Stil `base-nova`. Zusammengesetzte Klassen laufen über das Paket `cn` von shadcn.
- Vitest für Unit- und Integrationstests, Playwright für End-to-End-Tests ab Auftrag 2.
- Bibliotheken werden erst mit dem Auftrag installiert, der sie braucht. MapLibre, Dexie, Supabase und das Anthropic SDK stehen deshalb noch nicht in `package.json`.

## Folgen

Die Grundlage bleibt klein, und jeder Auftrag prüft die dann aktuelle Version. Ein Umstieg auf eine neuere TypeScript-Hauptversion wartet auf `eslint-config-next`.

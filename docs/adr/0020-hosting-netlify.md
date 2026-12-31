# 0020: Hosting bei Netlify

Status: angenommen

## Kontext

Lastenheft und erste Architektur nennen Vercel. Die App soll auf einem iPhone getestet werden, und ein Netlify-Konto war bereits eingerichtet.

## Entscheidung

Die App läuft bei Netlify, die Datenbank bleibt bei Supabase. `netlify.toml` bindet `@netlify/plugin-nextjs` ausdrücklich ein: Bei einem Upload ohne Git-Anbindung wurde das Plugin nicht automatisch geladen, der Build galt als erfolgreich, aber jede Seite antwortete mit 404.

Die Netlify-eigene Anmeldesperre ist abgeschaltet. Den Zugang schützen die Anmeldung der App (Registrierung in Supabase abgeschaltet) und RLS.

## Folgen

- Die Variablen aus `.env.example` werden in den Netlify-Einstellungen gepflegt. Eine Änderung wirkt erst nach einem neuen Deploy.
- Veröffentlicht wird bisher per Upload, nicht automatisch bei einem Merge auf `main`.
- Vorschau und Produktion sind nicht getrennt. Es gibt ein Supabase-Projekt.

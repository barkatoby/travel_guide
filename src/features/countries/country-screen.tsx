"use client";

import { PageHeader } from "@/components/states";
import {
  drivesOnLeft,
  RULES_DATE,
  rulesSource,
  TOLL_SOURCE,
  trafficRules,
  type CountryRules,
} from "@/domain/traffic-rules";
import { countryName, formatDate } from "@/lib/format";

const SECTIONS: [string, keyof CountryRules][] = [
  ["Vorfahrt", "priority"],
  ["Maut", "toll"],
  ["Parken", "parking"],
  ["Alkohol (Promille)", "alcohol"],
  ["Licht", "lights"],
  ["Ausrüstung", "equipment"],
  ["Winter", "winter"],
  ["Außerdem", "other"],
];

// Nur dort, wo die 112 sicher gilt.
const EMERGENCY_112 = new Set(
  "AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LT LU LV MT NL NO PL PT RO SE SI SK".split(
    " ",
  ),
);

/** „90, ausgeschildert auch mehr“: die Zahl groß, der Zusatz klein darunter. */
function Speed({ value }: { value: string }) {
  const [, number, note] =
    /^(\d+(?: (?:oder|bis) \d+)?),? *(.*)$/.exec(value) ?? [];
  if (!number) return <dd className="text-lg">{value}</dd>;
  return (
    <dd>
      <span className="font-heading text-2xl">{number}</span>
      {note && <span className="block text-sm">{note}</span>}
    </dd>
  );
}

export function CountryScreen({ code }: { code: string }) {
  const key = code.toUpperCase();
  const name = countryName(key);
  const rules = trafficRules(key);

  if (!rules) {
    return (
      <>
        <PageHeader title={name} />
        <p>Für dieses Land sind noch keine Verkehrsregeln hinterlegt.</p>
      </>
    );
  }

  const speeds = [
    ["Innerorts", rules.urban],
    ["Außerorts", rules.rural],
    ["Schnellstraße", rules.expressway],
    ["Autobahn", rules.motorway],
  ].filter((entry): entry is [string, string] => !!entry[1]);

  return (
    <>
      <PageHeader
        title={name}
        meta={drivesOnLeft(key) ? "Linksverkehr" : "Rechtsverkehr"}
      />
      <section
        aria-label="Tempolimits"
        className="flex flex-col gap-2 rounded-2xl bg-card p-4"
      >
        <h2 className="text-lg">Tempolimits für Pkw (km/h)</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {speeds.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <Speed value={value} />
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">Schilder gehen vor.</p>
      </section>
      <dl className="flex flex-col divide-y rounded-2xl bg-card px-4">
        {SECTIONS.map(([label, field]) => (
          <div key={field} className="py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="max-w-prose">
              {rules[field] ?? "Die Quelle nennt dazu nichts."}
            </dd>
          </div>
        ))}
        {EMERGENCY_112.has(key) && (
          <div className="py-3">
            <dt className="text-sm text-muted-foreground">Notruf</dt>
            <dd>
              <a href="tel:112" className="underline">
                112
              </a>
            </dd>
          </div>
        )}
      </dl>
      <p className="max-w-prose text-sm text-muted-foreground">
        Stand {formatDate(RULES_DATE)}, ohne Gewähr. Quellen:{" "}
        <a href={rulesSource(rules)} className="underline">
          ADAC {name}
        </a>{" "}
        und{" "}
        <a href={TOLL_SOURCE} className="underline">
          ADAC Maut
        </a>
        .
      </p>
    </>
  );
}

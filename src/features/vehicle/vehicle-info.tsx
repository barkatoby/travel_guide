"use client";

import Link from "next/link";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import {
  COMMUNITY_PRESSURES,
  COMMUNITY_SOURCES,
  TERRAIN_PRESSURES,
  TERRAIN_SOURCES,
  TERRAIN_WARNINGS,
  vehicleModel,
  type Source,
} from "@/domain/vehicle-models";
import { fuelRange } from "@/domain/fuel";
import { formatDistance } from "@/domain/geo";
import { hasTrailer, tripVehicle } from "@/domain/vehicle";
import { useUser } from "@/features/auth/session";
import { formatMeters, formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { listVehicles, type Vehicle } from "@/services/data/vehicles";

const meters = (value: number | null) =>
  value === null ? "nicht eingetragen" : formatMeters(Number(value));

/** Die selbst eingetragenen Maße und womit die Route rechnet. */
function ownRows(vehicle: Vehicle): [string, string][] {
  const route = tripVehicle(vehicle);
  const rows: [string, string][] = [
    ["Höhe", meters(vehicle.height_m)],
    ["Dachaufbau, zusätzlich", meters(vehicle.roof_height_m)],
    ["Breite", meters(vehicle.width_m)],
    ["Länge", meters(vehicle.length_m)],
  ];
  if (hasTrailer(vehicle)) {
    rows.push(
      ["Anhängerhöhe", meters(vehicle.trailer_height_m)],
      ["Anhängerbreite", meters(vehicle.trailer_width_m)],
      ["Anhängerlänge", meters(vehicle.trailer_length_m)],
    );
  }
  rows.push(
    ["Route rechnet mit Höhe", `${meters(route.height)} inkl. Reserve`],
    ["Route rechnet mit Breite", meters(route.width)],
  );
  if (route.topSpeed) {
    rows.push(["Höchsttempo mit Anhänger", `${route.topSpeed} km/h`]);
  }
  return rows;
}

/** Verbrauch, Tank und was daraus für die Tankstopps folgt. */
function fuelRows(vehicle: Vehicle): [string, string][] {
  const { consumption, tankL } = tripVehicle(vehicle);
  const range = fuelRange({ consumption, tankL });
  const value = (n: number | null, unit: string) =>
    n === null ? "nicht eingetragen" : `${formatNumber(n)} ${unit}`;
  return [
    ["Verbrauch", value(consumption, "l/100 km")],
    ["Tankgröße", value(tankL, "l")],
    ...(range
      ? ([
          ["Reichweite voll getankt", `etwa ${formatDistance(range.fullM)}`],
          ["Tankstopp spätestens nach", formatDistance(range.stopM)],
        ] satisfies [string, string][])
      : []),
  ];
}

const bar = (value: number | null) =>
  value === null ? "nicht eingetragen" : `${formatNumber(Number(value))} bar`;

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y text-sm">
      {rows.map(([term, value]) => (
        <div key={term} className="grid grid-cols-2 gap-3 py-1.5">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  return (
    <p className="text-xs text-muted-foreground">
      Quelle:{" "}
      {sources.map((source, i) => (
        <span key={source.url}>
          {i > 0 && ", "}
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            {source.label}
          </a>
        </span>
      ))}
    </p>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <h3 className="font-medium">{title}</h3>
      {children}
    </section>
  );
}

function VehicleSheet({ vehicle }: { vehicle: Vehicle }) {
  const model = vehicleModel(vehicle.model);
  return (
    <article aria-label={vehicle.name} className="flex flex-col gap-3">
      <div>
        <h2 className="break-words">{vehicle.name}</h2>
        {model && (
          <p className="text-sm text-muted-foreground">{model.label}</p>
        )}
      </div>

      <Card title="Deine Angaben">
        <Rows rows={ownRows(vehicle)} />
      </Card>

      <Card title="Tank und Tankstopps">
        <Rows rows={fuelRows(vehicle)} />
      </Card>

      <Card title="Reifen und Luftdruck auf der Straße">
        <Rows
          rows={[
            ["Deine Reifen", vehicle.tyre_size ?? "nicht eingetragen"],
            ["Eigener Wert vorn", bar(vehicle.tyre_front_bar)],
            ["Eigener Wert hinten", bar(vehicle.tyre_rear_bar)],
          ]}
        />
        <p className="text-sm">
          Maßgeblich ist der Aufkleber in der Fahrertür, auch für volle
          Beladung. Trage seine Werte beim Fahrzeug ein.
        </p>
        {model && (
          <>
            <h4 className="mt-2 text-sm font-medium">
              Aus Drittquellen, nicht vom Hersteller bestätigt
            </h4>
            <Rows
              rows={[
                [
                  "Normale Beladung, kalt",
                  `vorn ${bar(model.roadPressure.frontBar)}, hinten ${bar(model.roadPressure.rearBar)}`,
                ],
                ["Reifengrößen", model.roadPressure.tyreSizes.join(", ")],
              ]}
            />
            <Sources sources={model.roadPressure.sources} />
          </>
        )}
      </Card>

      <Card title="Luftdruck im Gelände (allgemeine Richtwerte)">
        <p className="text-sm text-muted-foreground">
          Keine Herstellerwerte. Gedacht für Reisefahrzeuge von etwa 2,5 bis 3
          t; Reifen und Beladung können andere Werte verlangen.
        </p>
        <Rows rows={TERRAIN_PRESSURES} />
        <ul className="list-disc pl-5 text-sm">
          {TERRAIN_WARNINGS.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
        <Sources sources={TERRAIN_SOURCES} />
      </Card>

      <Card title="AT-Reifen: Berichte aus der Offroad-Community">
        <p className="text-sm text-muted-foreground">
          Erfahrungen einzelner Fahrer, nicht geprüft und nicht speziell für
          deine Reifen. Die Warnhinweise oben gelten auch hier; ein Fahrer im
          Defender-Forum verlor bei etwa 0,8 bar zwei Reifen von der Felge.
        </p>
        <Rows rows={COMMUNITY_PRESSURES} />
        <Sources sources={COMMUNITY_SOURCES} />
      </Card>

      {model ? (
        <>
          {model.specs.map((group) => (
            <Card key={group.title} title={group.title}>
              <Rows rows={group.rows} />
            </Card>
          ))}
          <Sources sources={[model.source]} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Motor, Gewichte und Verbrauch erscheinen, wenn beim Fahrzeug ein
          Modell gewählt ist.{" "}
          <Link href="/einstellungen" className="underline">
            In den Einstellungen wählen
          </Link>
        </p>
      )}
    </article>
  );
}

export function VehicleInfo() {
  const user = useUser();
  const vehicles = useQuery(`vehicles:${user.id}`, () => listVehicles(user.id));

  return (
    <>
      <PageHeader title="Fahrzeug" />
      {vehicles.error && (
        <ErrorState error={vehicles.error} onRetry={vehicles.reload} />
      )}
      {!vehicles.data && !vehicles.error && <Loading />}
      {vehicles.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Noch kein Fahrzeug.{" "}
          <Link href="/einstellungen" className="underline">
            In den Einstellungen anlegen
          </Link>
        </p>
      )}
      <div className="flex w-full max-w-xl flex-col gap-8">
        {vehicles.data?.map((vehicle) => (
          <VehicleSheet key={vehicle.id} vehicle={vehicle} />
        ))}
      </div>
    </>
  );
}

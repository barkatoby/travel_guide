"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { ConfirmButton, Form, FormDialog } from "@/components/form-dialog";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { NavigationLinks } from "@/components/navigation-links";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { personalSchema, placeSchema, sourceSchema } from "@/domain/forms";
import {
  canEditPlace,
  formatCoordinates,
  PLANNING_LABELS,
  VERIFICATION_LABELS,
} from "@/domain/places";
import { localToday } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  addSource,
  deletePlace,
  getPlace,
  listCategories,
  listSources,
  removePlaceFromTrip,
  removeSource,
  savePersonalData,
  updatePlace,
  type Place,
} from "@/services/data/places";
import { PlaceFields } from "./place-fields";
import { PlacePhotos } from "./place-photos";
import { Assessment } from "./assessment";
import { PortalLinks } from "./portal-links";
import { Stay } from "./stay";

export function PlaceDetail({ placeId }: { placeId: string }) {
  const user = useUser();
  const router = useRouter();
  const place = useQuery(`place:${placeId}`, () => getPlace(user.id, placeId));
  const categories = useQuery("categories", listCategories);

  if (place.error) {
    return <ErrorState error={place.error} onRetry={place.reload} />;
  }
  if (place.data === undefined) return <Loading />;
  if (place.data === null) {
    return (
      <EmptyState title="Ort nicht gefunden">
        <p>Er wurde gelöscht, oder du hast keinen Zugriff.</p>
        <Link href="/orte" className="underline">
          Zu den Orten
        </Link>
      </EmptyState>
    );
  }
  const data = place.data;
  const editable = canEditPlace(data.linkRoles, data.created_by === user.id);
  const facts: [string, React.ReactNode][] = [
    [
      "Koordinaten",
      data.coordinates ? formatCoordinates(data.coordinates) : null,
    ],
    ["Adresse", data.address],
    ["Region", data.region],
    ["Land", data.country_code],
    [
      "Website",
      /^https?:\/\//.test(data.website) ? (
        <a
          href={data.website}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all underline"
        >
          {data.website}
        </a>
      ) : null,
    ],
    ["Telefon", data.phone || null],
    ["Preise", data.price_info],
    ["Öffnungszeiten", data.opening_hours],
    ["Saison", data.season],
  ];

  return (
    <>
      <PageHeader
        title={data.name}
        meta={[
          data.categoryLabel,
          VERIFICATION_LABELS[data.verification_status] +
            (data.verified_at ? ` am ${formatDate(data.verified_at)}` : ""),
        ]
          .filter(Boolean)
          .join(", ")}
      >
        {editable && categories.data && (
          <FormDialog
            title="Ort bearbeiten"
            trigger="Bearbeiten"
            triggerProps={{ variant: "outline" }}
            schema={placeSchema}
            submitLabel="Änderungen speichern"
            onSubmit={async (input) => {
              await updatePlace(data, input);
              place.reload();
            }}
          >
            {(errors) => (
              <PlaceFields
                place={data}
                categories={categories.data!}
                errors={errors}
              />
            )}
          </FormDialog>
        )}
      </PageHeader>
      <section className="flex flex-col gap-3">
        {data.description && (
          <p className="max-w-prose whitespace-pre-line">{data.description}</p>
        )}
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">
                {value ?? (
                  <span className="text-muted-foreground">Unbekannt</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <PortalLinks
          place={data}
          categoryKey={
            categories.data?.find((c) => c.id === data.category_id)?.key ?? null
          }
        />
        {data.coordinates && (
          <>
            <p>
              <Link href={`/karte?ort=${data.id}`} className="underline">
                Auf der Karte zeigen
              </Link>
            </p>
            <NavigationLinks to={data.coordinates} />
          </>
        )}
      </section>
      <PlacePhotos place={data} editable={editable} />
      <Research place={data} editable={editable} reload={place.reload} />
      <Stay
        key={`stay-${data.id}`}
        placeId={data.id}
        editable={editable}
        suggested={["Camping", "Unterkunft"].some((word) =>
          data.categoryLabel?.includes(word),
        )}
      />
      <TripLinks place={data} reload={place.reload} />
      <Personal key={data.id} place={data} reload={place.reload} />
      <Sources placeId={data.id} editable={editable} />
      {editable && (
        <section>
          <ConfirmButton
            trigger="Ort löschen"
            triggerProps={{ variant: "destructive" }}
            title={`„${data.name}“ löschen?`}
            description="Der Ort verschwindet aus allen Reisen, die ihn verwenden."
            confirmLabel="Ort löschen"
            onConfirm={async () => {
              await deletePlace(data.id);
              router.push("/orte");
            }}
          />
        </section>
      )}
    </>
  );
}

function TripLinks({ place, reload }: { place: Place; reload: () => void }) {
  if (place.trips.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2>In Reisen</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {place.trips.map((trip) => (
          <li
            key={trip.linkId}
            className="flex flex-wrap items-center justify-between gap-2 p-3"
          >
            <span>
              <Link href={`/reisen/${trip.tripId}/orte`} className="underline">
                {trip.name}
              </Link>
              , {PLANNING_LABELS[trip.planningStatus]}
            </span>
            {(trip.role === "owner" || trip.role === "editor") && (
              <ConfirmButton
                trigger="Aus Reise entfernen"
                triggerProps={{ variant: "ghost" }}
                title="Aus der Reise entfernen?"
                description="Der Ort bleibt gespeichert, verschwindet aber aus Tagesplan und Ortsliste dieser Reise."
                confirmLabel="Entfernen"
                onConfirm={async () => {
                  await removePlaceFromTrip(trip.tripId, place.id);
                  reload();
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Personal({ place, reload }: { place: Place; reload: () => void }) {
  const user = useUser();
  const [saved, setSaved] = useState(false);
  return (
    <section className="flex max-w-prose flex-col gap-3">
      <h2>Nur für dich</h2>
      <p className="text-sm text-muted-foreground">
        Mitreisende sehen diese Angaben nicht.
      </p>
      <Form
        schema={personalSchema}
        submitLabel="Meine Angaben speichern"
        onSubmit={async (input) => {
          await savePersonalData(user.id, place.id, input);
          setSaved(true);
          reload();
        }}
      >
        {(errors) => (
          <>
            <Checkbox
              label="Favorit"
              name="is_favorite"
              defaultChecked={place.personal?.is_favorite}
            />
            <Field label="Bewertung">
              <Select name="rating" defaultValue={place.personal?.rating ?? ""}>
                <option value="">Keine</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} von 5
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Private Notiz" error={errors.note}>
              <Textarea name="note" defaultValue={place.personal?.note ?? ""} />
            </Field>
          </>
        )}
      </Form>
      {saved && <p role="status">Gespeichert.</p>}
    </section>
  );
}

const isResearch = (source: { supported_fields: string[] | null }) =>
  !!source.supported_fields?.includes("research_summary");

function Research({
  place,
  editable,
  reload,
}: {
  place: Place;
  editable: boolean;
  reload: () => void;
}) {
  const sources = useQuery(`sources:${place.id}`, () => listSources(place.id));
  return (
    <Assessment
      place={place}
      sources={(sources.data ?? []).filter(isResearch)}
      editable={editable}
      onRemoved={() => {
        sources.reload();
        reload();
      }}
    />
  );
}

function Sources({
  placeId,
  editable,
}: {
  placeId: string;
  editable: boolean;
}) {
  // Quellen der Recherche stehen bei der Einschätzung.
  const sources = useQuery(`own-sources:${placeId}`, async () =>
    (await listSources(placeId)).filter((s) => !isResearch(s)),
  );
  return (
    <section className="flex flex-col gap-3">
      <h2>Quellen</h2>
      {sources.error && (
        <ErrorState error={sources.error} onRetry={sources.reload} />
      )}
      {sources.data?.length === 0 && (
        <p className="text-muted-foreground">Noch keine Quelle angegeben.</p>
      )}
      {!!sources.data?.length && (
        <ul className="divide-y rounded-xl border bg-card">
          {sources.data.map((source) => (
            <li
              key={source.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3"
            >
              <span className="min-w-0">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all underline"
                >
                  {source.publisher ?? source.url}
                </a>
                <span className="block text-sm text-muted-foreground">
                  Abgerufen am {formatDate(source.retrieved_at)}
                  {source.is_official && ", amtliche Quelle"}
                </span>
              </span>
              {editable && (
                <ConfirmButton
                  trigger="Entfernen"
                  triggerProps={{ variant: "ghost" }}
                  title="Quelle entfernen?"
                  description={source.url}
                  confirmLabel="Entfernen"
                  onConfirm={async () => {
                    await removeSource(source.id);
                    sources.reload();
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div>
          <FormDialog
            title="Quelle hinzufügen"
            trigger="Quelle hinzufügen"
            triggerProps={{ variant: "outline" }}
            schema={sourceSchema}
            submitLabel="Quelle speichern"
            onSubmit={async (input) => {
              await addSource(placeId, input);
              sources.reload();
            }}
          >
            {(errors) => (
              <>
                <Field label="Adresse der Seite" error={errors.url}>
                  <Input name="url" type="url" />
                </Field>
                <Field label="Herausgeber" error={errors.publisher}>
                  <Input name="publisher" />
                </Field>
                <Field label="Abgerufen am" error={errors.retrieved_at}>
                  <Input
                    name="retrieved_at"
                    type="date"
                    defaultValue={localToday()}
                  />
                </Field>
                <Checkbox label="Amtliche Quelle" name="is_official" />
              </>
            )}
          </FormDialog>
        </div>
      )}
    </section>
  );
}

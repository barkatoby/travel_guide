"use client";

import { ExternalLink } from "lucide-react";
import { Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { DayPlaceFields, TimeFields } from "@/components/trip-fields";
import { Input } from "@/components/ui/input";
import { bookingSchema, type FieldErrors } from "@/domain/forms";
import { BOOKING_KINDS, BOOKING_STATUS, label } from "@/domain/travel-modules";
import { HOME_CURRENCY } from "@/domain/rates";
import { canOnTrip } from "@/domain/trip-permissions";
import { formatDateTime, formatDay, formatInEuro } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getItinerary } from "@/services/data/itinerary";
import {
  deleteBooking,
  listBookings,
  saveBooking,
  type Booking,
} from "@/services/data/modules";
import type { TripWithRole } from "@/services/data/trips";
import { getLatestRates } from "@/services/rates/client";

export function Bookings({ trip }: { trip: TripWithRole }) {
  const data = useQuery(`bookings:${trip.id}`, async () => ({
    bookings: await listBookings(trip.id),
    plan: await getItinerary(trip.id),
  }));
  const currencies = [
    ...new Set(data.data?.bookings.flatMap((b) => b.currency ?? [])),
  ].sort();
  const rates = useQuery(`rates:${currencies}`, () =>
    getLatestRates(currencies),
  );
  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { bookings, plan } = data.data;
  const editable = canOnTrip(trip.role, "trip:edit-content");
  const days = plan.days.map((d) => ({ id: d.id, label: formatDay(d.date) }));
  const places = [...new Map(plan.places.map((p) => [p.placeId, p.name]))];
  const names = new Map(places);

  const dialog = (booking?: Booking) => {
    const title = booking ? "Buchung bearbeiten" : "Neue Buchung";
    return (
      <FormDialog
        title={title}
        trigger={booking ? "Bearbeiten" : title}
        triggerLabel={booking ? `${booking.title} bearbeiten` : undefined}
        triggerProps={booking ? { variant: "outline" } : undefined}
        schema={bookingSchema}
        submitLabel="Buchung speichern"
        onSubmit={async (input) => {
          await saveBooking(trip.id, input, booking?.id);
          data.reload();
        }}
      >
        {(errors: FieldErrors) => (
          <>
            <Field label="Bezeichnung" error={errors.title}>
              <Input name="title" defaultValue={booking?.title} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Art">
                <Select
                  name="kind"
                  defaultValue={booking?.kind ?? "accommodation"}
                >
                  {Object.entries(BOOKING_KINDS).map(([key, text]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Status" hint="Bestätigtes zählt im Budget.">
                <Select
                  name="status"
                  defaultValue={booking?.status ?? "planned"}
                >
                  {Object.entries(BOOKING_STATUS).map(([key, text]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <DayPlaceFields days={days} places={places} value={booking} />
            <TimeFields value={booking} errors={errors} />
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <Field label="Preis" error={errors.price}>
                <Input
                  name="price"
                  inputMode="decimal"
                  defaultValue={booking?.price ?? ""}
                />
              </Field>
              <Field label="Währung" error={errors.currency}>
                <Input
                  name="currency"
                  maxLength={3}
                  defaultValue={booking?.currency ?? HOME_CURRENCY}
                />
              </Field>
            </div>
            <Field
              label="Link"
              hint="Zum Beispiel die Seite des Campingplatzes."
              error={errors.url}
            >
              <Input
                name="url"
                inputMode="url"
                autoCapitalize="none"
                defaultValue={booking?.url ?? ""}
              />
            </Field>
            <Field
              label="Buchungsnummer"
              hint="Alle Mitglieder der Reise können sie sehen."
              error={errors.reference}
            >
              <Input name="reference" defaultValue={booking?.reference ?? ""} />
            </Field>
          </>
        )}
      </FormDialog>
    );
  };

  return (
    <>
      {editable && <div>{dialog()}</div>}
      {bookings.length === 0 && (
        <p className="text-muted-foreground">Noch keine Buchungen.</p>
      )}
      {bookings.length > 0 && (
        <ul className="flex flex-col gap-3">
          {bookings.map((b) => (
            <li key={b.id} className="rounded-xl border bg-card p-4">
              <p className="font-medium break-words">{b.title}</p>
              <p className="text-sm text-muted-foreground">
                {[
                  label(BOOKING_KINDS, b.kind),
                  BOOKING_STATUS[b.status],
                  b.starts_at && formatDateTime(b.starts_at),
                  b.ends_at && `bis ${formatDateTime(b.ends_at)}`,
                  b.place_id && names.get(b.place_id),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {(b.price !== null || b.reference) && (
                <p className="text-sm break-words">
                  {[
                    b.price !== null &&
                      formatInEuro(
                        Number(b.price),
                        b.currency ?? HOME_CURRENCY,
                        rates.data?.[b.currency ?? HOME_CURRENCY] ?? null,
                        true,
                      ),
                    b.reference && `Nummer ${b.reference}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
              {b.url && /^https?:\/\//i.test(b.url) && (
                <a
                  href={b.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex max-w-full items-center gap-1 text-sm underline"
                >
                  <span className="truncate">{new URL(b.url).hostname}</span>
                  <ExternalLink aria-hidden className="size-4 shrink-0" />
                </a>
              )}
              {editable && (
                <div className="mt-2 flex gap-2">
                  {dialog(b)}
                  <ConfirmButton
                    trigger="Löschen"
                    triggerLabel={`${b.title} löschen`}
                    triggerProps={{ variant: "ghost" }}
                    title="Buchung löschen?"
                    description={`„${b.title}“ wird nur hier entfernt. Beim Anbieter wird nichts storniert.`}
                    confirmLabel="Buchung löschen"
                    onConfirm={async () => {
                      await deleteBooking(b.id);
                      data.reload();
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

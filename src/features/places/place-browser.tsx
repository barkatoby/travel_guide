"use client";

import { Ellipsis, Plus, SlidersHorizontal, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Input } from "@/components/ui/input";
import { placeSchema } from "@/domain/forms";
import {
  PLANNING_LABELS,
  PLANNING_STATUSES,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
  type PlanningStatus,
  type VerificationStatus,
} from "@/domain/places";
import { useUser } from "@/features/auth/session";
import { isSamePlace } from "@/domain/places";
import { useQuery } from "@/lib/use-query";
import {
  addPlaceToTrip,
  createPlace,
  listCategories,
  listPlaces,
  setPlanningStatus,
  type Place,
} from "@/services/data/places";
import { NearbySearch } from "./nearby-search";
import { ResearchTransfer } from "./research-transfer";
import { EMPTY_FILTER, filterPlaces } from "./place-filter";
import { PlaceFields } from "./place-fields";

/** Ortsliste, wahlweise auf eine Reise beschränkt. */
export function PlaceBrowser({
  tripId,
  canEdit = true,
}: {
  tripId?: string;
  canEdit?: boolean;
}) {
  const user = useUser();
  const places = useQuery(`places:${user.id}`, () => listPlaces(user.id));
  const categories = useQuery("categories", listCategories);
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showMore, setShowMore] = useState<boolean>();
  const set = (change: Partial<typeof filter>) =>
    setFilter((old) => ({ ...old, ...change }));

  const failed = places.error ?? categories.error;
  if (failed) {
    return (
      <ErrorState
        error={failed}
        onRetry={() => {
          places.reload();
          categories.reload();
        }}
      />
    );
  }
  if (!places.data || !categories.data) return <Loading />;

  const inTrip = places.data.filter(
    (p) => !tripId || p.trips.some((t) => t.tripId === tripId),
  );
  const shown = filterPlaces(places.data, filter, tripId);
  // Zuordnen lassen sich nur Orte, die man auch ändern darf.
  // Eine schon vorhandene Kopie wird nicht noch einmal angeboten.
  const addable = places.data.filter(
    (p) =>
      !inTrip.some((own) => isSamePlace(own, p)) &&
      !p.linkRoles.includes("viewer"),
  );

  // Ohne Orte stehen die Wege zum ersten Ort gleich offen, und sie bleiben es.
  if (showMore === undefined && inTrip.length === 0) setShowMore(true);
  const more = showMore ?? false;
  const active = [
    filter.categoryId,
    filter.verification,
    filter.planning,
    filter.favoritesOnly,
  ].filter(Boolean).length;

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    places.reload();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {canEdit && (
          <FormDialog
            title="Neuer Ort"
            trigger={
              <>
                <Plus aria-hidden /> Neuer Ort
              </>
            }
            schema={placeSchema}
            submitLabel="Ort speichern"
            onSubmit={async (input) => {
              await createPlace(user.id, input, tripId);
              places.reload();
            }}
          >
            {(errors) => (
              <PlaceFields categories={categories.data!} errors={errors} />
            )}
          </FormDialog>
        )}
        {tripId && inTrip.length > 0 && (
          <Button
            variant="outline"
            aria-expanded={more}
            onClick={() => setShowMore(!more)}
          >
            <Ellipsis aria-hidden /> Weitere Aktionen
          </Button>
        )}
      </div>
      {tripId && (
        <div hidden={!more} className={more ? "flex flex-col gap-4" : ""}>
          {canEdit && addable.length > 0 && (
            <Select
              aria-label="Vorhandenen Ort zur Reise hinzufügen"
              className="max-w-72"
              value=""
              onChange={(event) => {
                const id = event.target.value;
                run(() => addPlaceToTrip(user.id, tripId, id));
              }}
            >
              <option value="">Vorhandenen Ort hinzufügen …</option>
              {addable.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}
          {canEdit && (
            <NearbySearch
              tripId={tripId}
              places={inTrip}
              categories={categories.data}
              onSaved={places.reload}
            />
          )}
          <ResearchTransfer
            tripId={tripId}
            places={inTrip}
            categories={categories.data}
            canEdit={canEdit}
            onImported={places.reload}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}

      {inTrip.length === 0 ? (
        <EmptyState title="Noch keine Orte">
          <p>
            {canEdit
              ? "Lege den ersten Ort an. Du kannst ihn später in weitere Reisen übernehmen."
              : "In dieser Reise ist noch kein Ort gespeichert."}
          </p>
        </EmptyState>
      ) : (
        <>
          <search className="flex flex-col gap-3">
            <div className="flex items-end gap-2">
              <Field label="Suche" className="min-w-0 flex-1">
                <Input
                  type="search"
                  value={filter.text}
                  onChange={(e) => set({ text: e.target.value })}
                />
              </Field>
              <Button
                variant="outline"
                aria-expanded={showFilters}
                onClick={() => setShowFilters(!showFilters)}
              >
                <SlidersHorizontal aria-hidden />
                Filter{active > 0 && ` (${active})`}
              </Button>
            </div>
            <div
              hidden={!showFilters}
              className={showFilters ? "grid grid-cols-2 gap-3" : ""}
            >
              <Field label="Kategorie">
                <Select
                  value={filter.categoryId}
                  onChange={(e) => set({ categoryId: e.target.value })}
                >
                  <option value="">Alle</option>
                  {categories.data.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Prüfstatus">
                <Select
                  value={filter.verification}
                  onChange={(e) =>
                    set({
                      verification: e.target.value as VerificationStatus | "",
                    })
                  }
                >
                  <option value="">Alle</option>
                  {VERIFICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {VERIFICATION_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Planung">
                <Select
                  value={filter.planning}
                  onChange={(e) =>
                    set({ planning: e.target.value as PlanningStatus | "" })
                  }
                >
                  <option value="">Alle</option>
                  {PLANNING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PLANNING_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Checkbox
                label="Nur Favoriten"
                checked={filter.favoritesOnly}
                onChange={(e) => set({ favoritesOnly: e.target.checked })}
              />
            </div>
          </search>
          <p role="status" className="text-sm text-muted-foreground">
            {shown.length} von {inTrip.length} Orten
          </p>
          <ul className="divide-y rounded-xl border bg-card">
            {shown.map((place) => (
              <PlaceRow
                key={place.id}
                place={place}
                tripId={tripId}
                canEdit={canEdit}
                onStatus={(linkId, status) =>
                  run(() => setPlanningStatus(linkId, status))
                }
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PlaceRow({
  place,
  tripId,
  canEdit,
  onStatus,
}: {
  place: Place;
  tripId?: string;
  canEdit: boolean;
  onStatus: (linkId: string, status: PlanningStatus) => void;
}) {
  const link = place.trips.find((t) => t.tripId === tripId);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 p-3">
      <Link
        href={`/orte/${place.id}`}
        className="min-w-0 flex-1 basis-56 py-1 hover:underline"
      >
        <span className="flex items-center gap-1.5 font-display text-lg break-words">
          {place.name}
          {place.personal?.is_favorite && (
            <Star
              role="img"
              aria-label="Favorit"
              className="size-4 shrink-0 fill-signal text-signal"
            />
          )}
        </span>
        <span className="block text-sm text-muted-foreground">
          {[
            place.categoryLabel,
            VERIFICATION_LABELS[place.verification_status],
            place.address,
          ]
            .filter(Boolean)
            .join(", ")}
        </span>
      </Link>
      {link &&
        (canEdit ? (
          <Select
            aria-label={`Planungsstatus von ${place.name}`}
            className="w-44"
            value={link.planningStatus}
            onChange={(e) =>
              onStatus(link.linkId, e.target.value as PlanningStatus)
            }
          >
            {PLANNING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PLANNING_LABELS[s]}
              </option>
            ))}
          </Select>
        ) : (
          <span className="text-sm">
            {PLANNING_LABELS[link.planningStatus]}
          </span>
        ))}
    </li>
  );
}

"use client";

import { Suspense, useSyncExternalStore } from "react";
import { Loading, PageHeader } from "@/components/states";
import { CountryScreen } from "@/features/countries/country-screen";
import { Start } from "@/features/dashboard/start";
import { Today } from "@/features/dashboard/today";
import { MoreScreen } from "@/features/menu/more-screen";
import { CurrentPlaces } from "@/features/trips/current-places";
import { MapScreen } from "@/features/map/map-screen";
import { SyncScreen } from "@/features/offline/sync-screen";
import { PlaceBrowser } from "@/features/places/place-browser";
import { PlaceDetail } from "@/features/places/place-detail";
import { Settings } from "@/features/settings/settings";
import { CurrentPlan } from "@/features/trips/current-plan";
import { TripActivities } from "@/features/trips/trip-activities";
import { TripBookings } from "@/features/trips/trip-bookings";
import { TripChecklist } from "@/features/trips/trip-checklist";
import { TripBudget } from "@/features/trips/trip-budget";
import { TripJournal } from "@/features/trips/trip-journal";
import { TripList } from "@/features/trips/trip-list";
import { TripOverview } from "@/features/trips/trip-overview";
import { TripPlaces } from "@/features/trips/trip-places";
import { TripPlan } from "@/features/trips/trip-plan";
import { TripSights } from "@/features/trips/trip-sights";
import { VehicleInfo } from "@/features/vehicle/vehicle-info";

const noSubscription = () => () => {};

/**
 * Ohne Verbindung liefert der Service Worker für jede Adresse diese eine Seite.
 * Sie zeigt anhand der Adresse die passende Ansicht aus den lokalen Daten.
 */
export function OfflineRouter() {
  const path = useSyncExternalStore(
    noSubscription,
    () => location.pathname,
    () => null,
  );
  if (path === null) return <Loading />;
  return <Suspense fallback={<Loading />}>{view(path)}</Suspense>;
}

function view(path: string) {
  const [section, id, sub] = path.split("/").filter(Boolean);
  switch (section) {
    case undefined:
    case "offline":
      return <Start />;
    case "reisen":
      if (!id) return <TripList />;
      if (sub === "planung") return <TripPlan tripId={id} />;
      if (sub === "orte") return <TripPlaces tripId={id} />;
      if (sub === "sehenswuerdigkeiten") return <TripSights tripId={id} />;
      if (sub === "budget") return <TripBudget tripId={id} />;
      if (sub === "journal") return <TripJournal tripId={id} />;
      if (sub === "aktivitaeten") return <TripActivities tripId={id} />;
      if (sub === "buchungen") return <TripBookings tripId={id} />;
      if (sub === "packliste")
        return <TripChecklist tripId={id} kind="packing" />;
      if (sub === "offen") return <TripChecklist tripId={id} kind="todo" />;
      return <TripOverview tripId={id} />;
    case "orte":
      if (id) return <PlaceDetail placeId={id} />;
      return (
        <>
          <PageHeader title="Orte" />
          <PlaceBrowser />
        </>
      );
    case "laender":
      return id ? <CountryScreen code={id} /> : <Start />;
    case "karte":
      return <MapScreen />;
    case "heute":
      return <Today />;
    case "mehr":
      return <MoreScreen />;
    case "reise-orte":
      return <CurrentPlaces />;
    case "planung":
      return <CurrentPlan />;
    case "abgleich":
      return <SyncScreen />;
    case "fahrzeug":
      return <VehicleInfo />;
    case "einstellungen":
      return <Settings />;
    default:
      return <Start />;
  }
}

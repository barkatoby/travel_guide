/** Aufrufe der eigenen Route Handler aus dem Browser. */
import type { NearbyHit, SearchKind } from "@/domain/discovery";
import type { Coordinates } from "@/domain/places";
import type { FoundSight } from "@/domain/sights";
import { supabase } from "../supabase/client";
import type { AddressHit, RouteRequest, RouteResult } from "./types";

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const response = await fetch(url, {
    ...init,
    headers: {
      ...init.headers,
      authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
  }).catch(() => {
    throw new RequestError(0, "Dafür brauchst du eine Verbindung.");
  });
  const body = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message: string };
  } | null;
  if (!response.ok || !body?.data) {
    throw new RequestError(
      response.status,
      body?.error?.message ?? "Der Dienst ist nicht erreichbar.",
    );
  }
  return body.data;
}

export const requestRoute = (request: RouteRequest) =>
  call<RouteResult>("/api/routes/calculate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

export const requestAddresses = (text: string, signal?: AbortSignal) =>
  call<AddressHit[]>(`/api/geocode?${new URLSearchParams({ text })}`, {
    signal,
  });

export const requestNearby = (
  query: { kind: SearchKind; center: Coordinates; radiusKm: number },
  signal?: AbortSignal,
) =>
  call<{ hits: NearbyHit[]; truncated: boolean }>(
    `/api/places/search?${new URLSearchParams({
      kind: query.kind,
      lat: String(query.center.lat),
      lng: String(query.center.lng),
      radius: String(query.radiusKm),
    })}`,
    { signal },
  );

export const requestSights = (path: Coordinates[]) =>
  call<{ hits: FoundSight[]; failed: number }>("/api/places/along", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });

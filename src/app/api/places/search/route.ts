import { z } from "zod";
import { RADII_KM, SEARCH_KINDS, type SearchKind } from "@/domain/discovery";
import { searchNearby } from "@/services/discovery/geoapify-places";
import { failure, respond } from "@/services/routing/api";

const querySchema = z.object({
  kind: z.enum(Object.keys(SEARCH_KINDS) as [SearchKind, ...SearchKind[]]),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce
    .number()
    .refine((km) => (RADII_KM as readonly number[]).includes(km)),
});

export async function GET(request: Request) {
  return respond(request, { name: "places", perHour: 100 }, async () => {
    const query = querySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!query.success) {
      return failure(400, "invalid_input", "Die Suche ist unvollständig.");
    }
    const { kind, lat, lng, radius } = query.data;
    const result = await searchNearby(
      { kind, center: { lat, lng }, radiusKm: radius },
      process.env.GEOAPIFY_API_KEY,
    );
    return Response.json({ data: result });
  });
}

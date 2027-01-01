import { z } from "zod";
import { pathLength } from "@/domain/geo";
import { sightsAlong } from "@/services/discovery/geoapify-sights";
import { failure, respond } from "@/services/routing/api";

const MAX_DAY_METERS = 3_000_000;

const bodySchema = z.object({
  path: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .min(1)
    .max(2000)
    .refine((path) => pathLength(path) <= MAX_DAY_METERS),
});

export async function POST(request: Request) {
  // Eine Suche löst bis zu 30 Anfragen beim Kartendienst aus.
  return respond(request, { name: "sights", perHour: 20 }, async () => {
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return failure(400, "invalid_input", "Die Suche ist unvollständig.");
    }
    const data = await sightsAlong(
      body.data.path,
      process.env.GEOAPIFY_API_KEY,
    );
    return Response.json({ data });
  });
}

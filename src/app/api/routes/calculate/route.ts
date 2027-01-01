import { failure, respond } from "@/services/routing/api";
import { calculateProfileRoute } from "@/services/routing/profile";
import { routeRequestSchema } from "@/services/routing/schema";
import { calculateRoute, calculateSeaRoute } from "@/services/routing/valhalla";

export async function POST(request: Request) {
  return respond(request, { name: "route", perHour: 200 }, async () => {
    const input = routeRequestSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!input.success) {
      return failure(400, "invalid_input", "Ungültige Anfrage.");
    }
    const { profile } = input.data;
    const data = input.data.sea
      ? await calculateSeaRoute(input.data)
      : profile && profile !== "fast"
        ? await calculateProfileRoute(input.data, {
            geoapifyKey: process.env.GEOAPIFY_API_KEY,
          })
        : await calculateRoute(input.data);
    return Response.json({ data });
  });
}

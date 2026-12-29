import { failure, respond } from "@/services/routing/api";
import { routeRequestSchema } from "@/services/routing/schema";
import { calculateRoute } from "@/services/routing/valhalla";

export async function POST(request: Request) {
  return respond(request, { name: "route", perHour: 200 }, async () => {
    const input = routeRequestSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!input.success) {
      return failure(400, "invalid_input", "Ungültige Anfrage.");
    }
    return Response.json({ data: await calculateRoute(input.data) });
  });
}

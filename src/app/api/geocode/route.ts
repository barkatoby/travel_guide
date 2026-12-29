import { failure, respond } from "@/services/routing/api";
import { searchAddress } from "@/services/routing/geoapify";
import { searchTextSchema } from "@/services/routing/schema";

export async function GET(request: Request) {
  return respond(request, { name: "geocode", perHour: 300 }, async () => {
    const text = searchTextSchema.safeParse(
      new URL(request.url).searchParams.get("text"),
    );
    if (!text.success) {
      return failure(400, "invalid_input", "Bitte mindestens 3 Zeichen.");
    }
    const hits = await searchAddress(text.data, process.env.GEOAPIFY_API_KEY);
    return Response.json({ data: hits });
  });
}

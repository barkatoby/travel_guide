import { importPlan, importRequestSchema } from "@/services/import/server";
import { failure, respond } from "@/services/routing/api";

/** 1 MB Datei, als JSON-Zeichenkette verpackt, dazu die Zustimmungen. */
const MAX_BODY = 2_200_000;

export async function POST(request: Request) {
  return respond(request, { name: "import", perHour: 60 }, async (user) => {
    const body = await request.text();
    if (body.length > MAX_BODY) {
      return failure(413, "too_large", "Die Datei ist zu groß.");
    }
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      // Unten als ungültig beantwortet.
    }
    const input = importRequestSchema.safeParse(parsed);
    if (!input.success) {
      return failure(400, "invalid_input", "Ungültige Anfrage.");
    }
    const token = request.headers.get("authorization")!.replace(/^Bearer /, "");
    return importPlan(input.data, token, user);
  });
}

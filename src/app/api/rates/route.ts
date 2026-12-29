import { z } from "zod";
import { failure, respond } from "@/services/routing/api";
import { fetchRate } from "@/services/rates/ecb";

const query = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  date: z.iso.date().optional(),
});

export async function GET(request: Request) {
  return respond(request, { name: "rates", perHour: 300 }, async () => {
    const params = new URL(request.url).searchParams;
    const input = query.safeParse(Object.fromEntries(params));
    if (!input.success) {
      return failure(400, "invalid_input", "Währung oder Datum ist ungültig.");
    }
    const today = new Date().toISOString().slice(0, 10);
    const { currency, date = today } = input.data;
    const rate = await fetchRate(currency, date < today ? date : today);
    return rate
      ? Response.json({ data: rate })
      : failure(404, "no_rate", "Für diese Währung gibt es keinen Kurs.");
  });
}

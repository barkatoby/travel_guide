import { bookedCosts, type Expense } from "@/domain/budget";
import { getLatestRates } from "../rates/client";
import type { Booking } from "./modules";

/** Gebuchte, noch nicht bezahlte Kosten, mit dem neuesten Kurs umgerechnet. */
export async function getBookedCosts(bookings: Booking[], expenses: Expense[]) {
  const priced = bookings.map((b) => ({
    ...b,
    price: b.price === null ? null : Number(b.price),
  }));
  const currencies = [...new Set(priced.flatMap((b) => b.currency ?? []))];
  return bookedCosts(priced, expenses, await getLatestRates(currencies));
}

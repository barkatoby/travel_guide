/** Auswertung der Reisekosten (Lastenheft, Abschnitt 3.8). Rechnet in Cent. */

import { HOME_CURRENCY } from "./rates";

export const EXPENSE_CATEGORIES = {
  fuel: "Kraftstoff",
  ferry: "Fähren",
  toll: "Maut",
  camping: "Camping",
  accommodation: "Unterkünfte",
  food: "Verpflegung",
  activity: "Aktivitäten",
  other: "Sonstiges",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

export const categoryLabel = (key: string) =>
  EXPENSE_CATEGORIES[key as ExpenseCategory] ?? key;

export interface Expense {
  id: string;
  category: string;
  amount: number;
  currency: string;
  /** Wert einer Einheit der Ausgabenwährung in der Reisewährung. */
  exchangeRate: number | null;
  date: string;
  visibility: "private" | "shared";
  paidBy: string | null;
  /** Rückzahlung zwischen Mitreisenden, keine Reisekosten. */
  isRepayment: boolean;
  shares: Share[];
  /** Buchung, die mit dieser Ausgabe bezahlt wird. */
  bookingId?: string | null;
}

export interface Share {
  userId: string;
  /** In der Währung der Ausgabe. */
  amount: number;
  /** Nur bei Aufteilung in Prozent. */
  percent: number | null;
}

/** Teilt einen Betrag; übrige Cent gehen an die ersten Beteiligten. */
export function splitEvenly(amount: number, userIds: string[]): Share[] {
  const cents = Math.round(amount * 100);
  const base = Math.floor(cents / userIds.length);
  const rest = cents - base * userIds.length;
  return userIds.map((userId, i) => ({
    userId,
    amount: (base + (i < rest ? 1 : 0)) / 100,
    percent: null,
  }));
}

export const SPLIT_MODES = {
  equal: "Zu gleichen Teilen",
  percent: "In Prozent",
  amount: "Feste Beträge",
} as const;
export type SplitMode = keyof typeof SPLIT_MODES;

/**
 * Anteile aus den Eingaben je Person. Wirft mit einer Meldung für die
 * Oberfläche, wenn die Aufteilung nicht das Ganze ergibt. Bei Prozent und
 * festen Beträgen heißt ein leeres Feld: kein Anteil.
 */
export function buildShares(
  mode: SplitMode,
  amount: number,
  entries: { userId: string; value: string }[],
): Share[] {
  if (mode === "equal") {
    if (entries.length === 0) {
      throw new Error("Wähle mindestens eine Person.");
    }
    return splitEvenly(
      amount,
      entries.map((e) => e.userId),
    );
  }

  // Cent beziehungsweise Hundertstel Prozent.
  const parts = entries
    .filter((e) => e.value.trim() !== "")
    .map((e) => {
      const text = e.value.trim().replace(",", ".");
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) {
        throw new Error("Anteile als Zahl ohne Tausenderpunkte, etwa 12,50.");
      }
      return { userId: e.userId, value: Math.round(Number(text) * 100) };
    })
    .filter((p) => p.value > 0);
  const sum = parts.reduce((total, p) => total + p.value, 0);
  const cents = Math.round(amount * 100);

  if (mode === "amount") {
    if (sum !== cents || parts.length === 0) {
      throw new Error(
        "Die Anteile müssen zusammen den Rechnungsbetrag ergeben.",
      );
    }
    return parts.map((p) => ({
      userId: p.userId,
      amount: p.value / 100,
      percent: null,
    }));
  }

  if (sum !== 10000) {
    throw new Error("Die Prozente müssen zusammen 100 ergeben.");
  }
  const shares = parts.map((p) => Math.floor((cents * p.value) / 10000));
  let rest = cents - shares.reduce((total, s) => total + s, 0);
  return parts.map((p, i) => ({
    userId: p.userId,
    amount: (shares[i] + (rest-- > 0 ? 1 : 0)) / 100,
    percent: p.value / 100,
  }));
}

export function rateFor(expense: Expense, currency: string) {
  return expense.currency === currency ? 1 : expense.exchangeRate;
}

export interface Summary {
  shared: number;
  personal: number;
  byCategory: [string, number][];
  /** Nur gemeinsame Ausgaben, für den Vergleich mit dem Plan. */
  sharedByCategory: [string, number][];
  byDay: [string, number][];
  /** Je Person: was sie bezahlt hat und was auf sie entfällt. */
  byPerson: { userId: string; paid: number; owed: number }[];
  /** Fremdwährung ohne Kurs, in keiner Summe enthalten. */
  unconverted: Expense[];
}

export function summarize(expenses: Expense[], currency: string): Summary {
  let shared = 0;
  let personal = 0;
  const categories = new Map<string, number>();
  const sharedCategories = new Map<string, number>();
  const days = new Map<string, number>();
  const people = new Map<string, { paid: number; owed: number }>();
  const unconverted: Expense[] = [];
  const person = (id: string) => {
    let entry = people.get(id);
    if (!entry) people.set(id, (entry = { paid: 0, owed: 0 }));
    return entry;
  };
  const add = (map: Map<string, number>, key: string, value: number) =>
    map.set(key, (map.get(key) ?? 0) + value);

  for (const expense of expenses) {
    if (expense.isRepayment) continue;
    const rate = rateFor(expense, currency);
    if (rate === null) {
      unconverted.push(expense);
      continue;
    }
    const cents = Math.round(expense.amount * rate * 100);
    add(categories, expense.category, cents);
    add(days, expense.date, cents);
    if (expense.visibility === "private") {
      personal += cents;
      continue;
    }
    shared += cents;
    add(sharedCategories, expense.category, cents);
    if (expense.paidBy) person(expense.paidBy).paid += cents;
    for (const share of expense.shares) {
      person(share.userId).owed += Math.round(share.amount * rate * 100);
    }
  }

  const money = (cents: number) => cents / 100;
  const ranked = (map: Map<string, number>): [string, number][] =>
    [...map]
      .sort((a, b) => b[1] - a[1])
      .map(([key, value]) => [key, money(value)]);
  return {
    shared: money(shared),
    personal: money(personal),
    byCategory: ranked(categories),
    sharedByCategory: ranked(sharedCategories),
    byDay: [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [key, money(value)]),
    byPerson: [...people].map(([userId, p]) => ({
      userId,
      paid: money(p.paid),
      owed: money(p.owed),
    })),
    unconverted,
  };
}

export interface PricedBooking {
  id: string;
  title: string;
  kind: string;
  status: string;
  price: number | null;
  currency: string | null;
}

/** Bestätigte Buchung, die noch nicht (ganz) als Ausgabe erfasst ist. */
export interface BookedCost {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** Offener Betrag in der Währung der Buchung. */
  open: number;
  currency: string;
}

const bookingCategory = (kind: string): ExpenseCategory =>
  kind === "accommodation" || kind === "ferry" || kind === "activity"
    ? kind
    : "other";

export function addByCategory(
  ...lists: [string, number][][]
): [string, number][] {
  const cents = new Map<string, number>();
  for (const [category, value] of lists.flat()) {
    cents.set(category, (cents.get(category) ?? 0) + Math.round(value * 100));
  }
  return [...cents].map(([category, value]) => [category, value / 100]);
}

/**
 * Was laut Buchungen an Kosten feststeht. Gemeinsame Ausgaben, die zu einer
 * Buchung gehören, ziehen sich ab, damit nichts doppelt zählt. In anderer
 * Währung ersetzt die Ausgabe die Buchung ganz: Der Kurs am Zahltag weicht ab.
 */
export function bookedCosts(
  bookings: PricedBooking[],
  expenses: Expense[],
  rates: Record<string, number | null>,
) {
  const items: BookedCost[] = [];
  const amounts: [string, number][] = [];
  let unconverted = 0;
  for (const booking of bookings) {
    if (booking.status !== "confirmed" || booking.price === null) continue;
    const currency = booking.currency ?? HOME_CURRENCY;
    const paid = expenses.filter(
      (e) =>
        e.bookingId === booking.id &&
        e.visibility === "shared" &&
        !e.isRepayment,
    );
    const cents = paid.some((e) => e.currency !== currency)
      ? 0
      : Math.round(Number(booking.price) * 100) -
        paid.reduce((sum, e) => sum + Math.round(e.amount * 100), 0);
    if (cents <= 0) continue;
    const category = bookingCategory(booking.kind);
    const open = cents / 100;
    items.push({
      id: booking.id,
      title: booking.title,
      category,
      open,
      currency,
    });
    const rate = currency === HOME_CURRENCY ? 1 : (rates[currency] ?? null);
    if (rate === null) unconverted++;
    else amounts.push([category, Math.round(cents * rate) / 100]);
  }
  const byCategory = addByCategory(amounts);
  const total =
    byCategory.reduce((sum, [, v]) => sum + Math.round(v * 100), 0) / 100;
  return { items, byCategory, total, unconverted };
}

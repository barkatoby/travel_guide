/** Auswertung der Reisekosten (Lastenheft, Abschnitt 3.8). Rechnet in Cent. */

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
  shares: { userId: string; amount: number }[];
}

/** Teilt einen Betrag; übrige Cent gehen an die ersten Beteiligten. */
export function splitEvenly(amount: number, userIds: string[]) {
  const cents = Math.round(amount * 100);
  const base = Math.floor(cents / userIds.length);
  const rest = cents - base * userIds.length;
  return userIds.map((userId, i) => ({
    userId,
    amount: (base + (i < rest ? 1 : 0)) / 100,
  }));
}

function rateFor(expense: Expense, currency: string) {
  return expense.currency === currency ? 1 : expense.exchangeRate;
}

export interface Summary {
  shared: number;
  personal: number;
  byCategory: [string, number][];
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
    if (expense.paidBy) person(expense.paidBy).paid += cents;
    for (const share of expense.shares) {
      person(share.userId).owed += Math.round(share.amount * rate * 100);
    }
  }

  const money = (cents: number) => cents / 100;
  return {
    shared: money(shared),
    personal: money(personal),
    byCategory: [...categories]
      .sort((a, b) => b[1] - a[1])
      .map(([key, value]) => [key, money(value)]),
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

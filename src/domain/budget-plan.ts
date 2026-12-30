import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./budget";

/** Geplantes Budget je Kategorie in Euro, für alle und die ganze Reise. */
export type BudgetPlan = Partial<Record<ExpenseCategory, number>>;

/** Grenzen des Preisniveaus in Euro je Person und Woche. */
const CHEAP_BELOW = 500;
const EXPENSIVE_ABOVE = 1000;

export const PRICE_LEVEL_LABELS = { 1: "günstig", 2: "mittel", 3: "teuer" };
export type PriceLevel = keyof typeof PRICE_LEVEL_LABELS;

/** Wie bei Restaurants: € günstig, €€ mittel, €€€ teuer. */
export function priceLevel(weekly: number): PriceLevel {
  if (weekly < CHEAP_BELOW) return 1;
  return weekly > EXPENSIVE_ABOVE ? 3 : 2;
}

const categories = Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[];

/** Liest die Spalte `trips.budget_plan`; Unbekanntes bleibt weg. */
export function readBudgetPlan(value: unknown): BudgetPlan {
  const plan: BudgetPlan = {};
  if (!value || typeof value !== "object") return plan;
  for (const key of categories) {
    const amount = (value as Record<string, unknown>)[key];
    if (typeof amount === "number" && amount >= 0) plan[key] = amount;
  }
  return plan;
}

export function plannedTotal(
  budget: number | null,
  plan: BudgetPlan,
): number | null {
  const amounts = Object.values(plan);
  if (amounts.length === 0) return budget;
  return amounts.reduce((sum, a) => sum + Math.round(a * 100), 0) / 100;
}

/** Das geplante Budget einer Reise, wie es überall angezeigt wird. */
export function tripBudget(trip: {
  budget: number | null;
  budget_plan?: unknown;
}) {
  return plannedTotal(
    trip.budget === null ? null : Number(trip.budget),
    readBudgetPlan(trip.budget_plan),
  );
}

export function comparePlan(plan: BudgetPlan, spent: [string, number][]) {
  const actual = new Map(spent);
  const keys = [
    ...categories.filter((key) => plan[key] !== undefined),
    ...spent
      .map(([key]) => key)
      .filter((key) => plan[key as ExpenseCategory] === undefined),
  ];
  return keys.map((category) => {
    const planned = plan[category as ExpenseCategory] ?? null;
    const amount = actual.get(category) ?? 0;
    return {
      category,
      planned,
      spent: amount,
      difference:
        planned === null
          ? null
          : (Math.round(amount * 100) - Math.round(planned * 100)) / 100,
    };
  });
}

export function perPersonPerWeek(
  total: number,
  persons: number,
  start: string | null,
  end: string | null,
): number | null {
  if (!start || !end || persons < 1) return null;
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
  return Math.round((total / persons / (days / 7)) * 100) / 100;
}

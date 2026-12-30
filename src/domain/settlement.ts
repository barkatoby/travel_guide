import { rateFor, type Expense } from "./budget";

/** Wer wem etwas schuldet, aus den gemeinsamen Ausgaben und Rückzahlungen. */

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export function settle(expenses: Expense[], currency: string) {
  // Cent je Person: positiv bekommt Geld, negativ schuldet.
  const balances = new Map<string, number>();
  const skipped: Expense[] = [];
  const add = (id: string, cents: number) =>
    balances.set(id, (balances.get(id) ?? 0) + cents);

  for (const expense of expenses) {
    if (expense.visibility !== "shared") continue;
    const rate = rateFor(expense, currency);
    const split = expense.shares.reduce(
      (sum, s) => sum + Math.round(s.amount * 100),
      0,
    );
    if (
      rate === null ||
      !expense.paidBy ||
      expense.shares.length === 0 ||
      split !== Math.round(expense.amount * 100)
    ) {
      skipped.push(expense);
      continue;
    }
    // Gutgeschrieben wird die Summe der Anteile, damit nach dem Runden
    // nichts übrig bleibt.
    for (const share of expense.shares) {
      const cents = Math.round(share.amount * rate * 100);
      add(share.userId, -cents);
      add(expense.paidBy, cents);
    }
  }

  // Größte Schuld an größtes Guthaben: höchstens eine Überweisung weniger als
  // Personen.
  const open = (sign: 1 | -1) =>
    [...balances]
      .map(([id, cents]) => ({ id, cents: cents * sign }))
      .filter((p) => p.cents > 0)
      .sort((a, b) => b.cents - a.cents || a.id.localeCompare(b.id));
  const creditors = open(1);
  const debtors = open(-1);
  const transfers: Transfer[] = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const cents = Math.min(creditors[c].cents, debtors[d].cents);
    transfers.push({
      from: debtors[d].id,
      to: creditors[c].id,
      amount: cents / 100,
    });
    if ((creditors[c].cents -= cents) === 0) c++;
    if ((debtors[d].cents -= cents) === 0) d++;
  }
  return { transfers, skipped };
}

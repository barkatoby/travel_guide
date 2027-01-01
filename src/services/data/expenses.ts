import type { Expense, Share } from "@/domain/budget";
import type { ExpenseInput } from "@/domain/forms";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, save } from "../sync/session";

export type TripExpense = Expense & {
  description: string | null;
  createdBy: string | null;
};

async function shareRows(expenseId?: string) {
  const db = await localDb();
  const rows = (await db
    .rows("expense_shares")
    .toArray()) as unknown as Row<"expense_shares">[];
  return rows.filter(
    (s) => !s.deleted_at && (!expenseId || s.expense_id === expenseId),
  );
}

/** Alle für das Konto sichtbaren Ausgaben einer Reise. */
export async function listExpenses(tripId: string): Promise<TripExpense[]> {
  const db = await localDb();
  const rows = (await db
    .rows("expenses")
    .toArray()) as unknown as Row<"expenses">[];
  const shares = Map.groupBy(await shareRows(), (s) => s.expense_id);
  return rows
    .filter((e) => e.trip_id === tripId && !e.deleted_at)
    .sort(
      (a, b) =>
        b.spent_on.localeCompare(a.spent_on) ||
        b.created_at.localeCompare(a.created_at),
    )
    .map((e) => ({
      id: e.id,
      category: e.category,
      amount: Number(e.amount),
      currency: e.currency,
      exchangeRate: e.exchange_rate === null ? null : Number(e.exchange_rate),
      date: e.spent_on,
      visibility: e.visibility,
      paidBy: e.paid_by,
      // Zeilen, die vor dieser Spalte geladen wurden, haben sie noch nicht.
      isRepayment: e.is_repayment ?? false,
      bookingId: e.booking_id ?? null,
      description: e.description,
      createdBy: e.created_by,
      shares: (shares.get(e.id) ?? []).map((s) => ({
        userId: s.user_id,
        amount: Number(s.amount),
        percent: s.percent == null ? null : Number(s.percent),
      })),
    }));
}

/**
 * Legt eine Ausgabe an oder ändert sie, samt Anteilen. Private Ausgaben werden
 * nicht aufgeteilt.
 */
export async function saveExpense(
  tripId: string,
  userId: string,
  input: ExpenseInput & { is_repayment?: boolean },
  shares: Share[],
  existingId?: string,
) {
  const id = existingId ?? crypto.randomUUID();
  const fields = { ...input };
  const changes: Change[] = [
    existingId
      ? { table: "expenses", id, action: "update", fields }
      : {
          table: "expenses",
          id,
          action: "insert",
          fields: { ...fields, trip_id: tripId },
          local: { ...fields, trip_id: tripId, created_by: userId },
        },
  ];

  const wanted = new Map(
    (input.visibility === "shared" ? shares : []).map((s) => [s.userId, s]),
  );
  for (const row of existingId ? await shareRows(id) : []) {
    const share = wanted.get(row.user_id);
    wanted.delete(row.user_id);
    const percent = row.percent == null ? null : Number(row.percent);
    if (share?.amount === Number(row.amount) && share.percent === percent) {
      continue;
    }
    changes.push({
      table: "expense_shares",
      id: row.id,
      action: "update",
      fields: share
        ? { amount: share.amount, percent: share.percent }
        : { deleted_at: new Date().toISOString() },
    });
  }
  for (const { userId: user, amount, percent } of wanted.values()) {
    changes.push({
      table: "expense_shares",
      id: crypto.randomUUID(),
      action: "insert",
      fields: {
        trip_id: tripId,
        expense_id: id,
        user_id: user,
        amount,
        percent,
      },
    });
  }
  await save(changes);
}

export async function deleteExpense(id: string) {
  await save([
    {
      table: "expenses",
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);
}

/** Trägt einen Kurs nach, der beim Erfassen ohne Netz gefehlt hat. */
export async function setExpenseRate(id: string, rate: number) {
  await save([
    {
      table: "expenses",
      id,
      action: "update",
      fields: { exchange_rate: rate },
    },
  ]);
}

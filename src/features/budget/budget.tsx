"use client";

import { useEffect, useRef } from "react";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import {
  addByCategory,
  buildShares,
  categoryLabel,
  summarize,
  type SplitMode,
} from "@/domain/budget";
import { tripBudget } from "@/domain/budget-plan";
import { expenseFormSchema, type FieldErrors } from "@/domain/forms";
import { HOME_CURRENCY, keepRate } from "@/domain/rates";
import type { Transfer } from "@/domain/settlement";
import { canOnTrip } from "@/domain/trip-permissions";
import { useUser } from "@/features/auth/session";
import { formatDate, formatInEuro, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  deleteExpense,
  listExpenses,
  saveExpense,
  setExpenseRate,
  type TripExpense,
} from "@/services/data/expenses";
import { getBookedCosts } from "@/services/data/booked";
import { listMembers } from "@/services/data/members";
import { listBookings } from "@/services/data/modules";
import { getTrip, type TripWithRole } from "@/services/data/trips";
import { getRate } from "@/services/rates/client";
import { ExpenseFields, type Prefill } from "./expense-fields";
import { Plan } from "./plan-section";
import { Settlement } from "./settlement-section";

export function Budget({ trip: initial }: { trip: TripWithRole }) {
  const user = useUser();
  const data = useQuery(`budget:${initial.id}`, async () => {
    const expenses = await listExpenses(initial.id);
    const bookings = await listBookings(initial.id);
    return {
      // Neu gelesen, damit ein gespeicherter Plan sofort erscheint.
      trip: (await getTrip(initial.id, user.id)) ?? initial,
      expenses,
      bookings,
      booked: await getBookedCosts(bookings, expenses),
      members: await listMembers(initial.id),
    };
  });
  useMissingRates(
    data.data?.expenses,
    user.id,
    canOnTrip(initial.role, "trip:edit-content"),
    data.reload,
  );

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { trip, expenses, bookings, booked, members } = data.data;
  // Eine schon verknüpfte Buchung bleibt wählbar, auch wenn sie nicht mehr
  // bestätigt ist; sonst ginge die Verknüpfung beim Bearbeiten verloren.
  const payable = (linked?: string | null) =>
    bookings.filter(
      (b) => (b.status === "confirmed" && b.price !== null) || b.id === linked,
    );
  const canShare = canOnTrip(trip.role, "trip:edit-content");
  const summary = summarize(expenses, HOME_CURRENCY);
  const money = (value: number) => formatMoney(value, HOME_CURRENCY);
  const budget = tripBudget(trip);
  const used =
    (Math.round(summary.shared * 100) + Math.round(booked.total * 100)) / 100;
  const costs = expenses.filter((e) => !e.isRepayment);
  const name = (id: string | null) =>
    members.find((m) => m.userId === id)?.name ?? "Ehemaliges Mitglied";

  const fields = (
    errors: FieldErrors,
    expense?: TripExpense,
    prefill?: Prefill,
  ) => (
    <ExpenseFields
      bookings={payable(expense?.bookingId)}
      prefill={prefill}
      userId={user.id}
      members={members}
      canShare={canShare}
      expense={expense}
      errors={errors}
    />
  );
  const rate = async (
    input: { currency: string; spent_on: string; exchange_rate: number | null },
    previous?: TripExpense,
  ) =>
    keepRate(input, previous) ??
    (input.currency === HOME_CURRENCY
      ? null
      : await getRate(input.currency, input.spent_on));

  const submit =
    (expense?: TripExpense) =>
    async ({
      split,
      booking_id,
      ...input
    }: ReturnType<typeof expenseFormSchema.parse>) => {
      // Private Ausgaben gehören zu keiner Buchung.
      const booking = input.visibility === "shared" ? booking_id : null;
      let shares: ReturnType<typeof buildShares> = [];
      if (input.visibility === "shared") {
        const { mode, entries } = JSON.parse(split) as {
          mode: SplitMode;
          entries: { userId: string; value: string }[];
        };
        shares = buildShares(mode, input.amount, entries);
      }
      await saveExpense(
        trip.id,
        user.id,
        {
          ...input,
          exchange_rate: await rate(input, expense),
          // Ohne Buchung bleibt das Feld weg, außer eine wird gelöst. Fehlt
          // das Feld im Formular, bleibt die Verknüpfung.
          ...(booking || (booking === null && expense?.bookingId)
            ? { booking_id: booking }
            : {}),
        },
        shares,
        expense?.id,
      );
      data.reload();
    };

  const repay = async (
    transfer: Transfer,
    input: {
      amount: number;
      currency: string;
      spent_on: string;
      exchange_rate: number | null;
    },
  ) => {
    await saveExpense(
      trip.id,
      user.id,
      {
        ...input,
        exchange_rate: await rate(input),
        category: "other",
        description: null,
        paid_by: transfer.from,
        visibility: "shared",
        is_repayment: true,
      },
      [{ userId: transfer.to, amount: input.amount, percent: null }],
    );
    data.reload();
  };

  return (
    <>
      <section className="flex flex-col gap-3">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
          <dt className="text-muted-foreground">Geplant</dt>
          <dd>{budget === null ? "Nicht angegeben" : money(budget)}</dd>
          <dt className="text-muted-foreground">Gemeinsam ausgegeben</dt>
          <dd>{money(summary.shared)}</dd>
          {booked.total > 0 && (
            <>
              <dt className="text-muted-foreground">Gebucht, noch offen</dt>
              <dd>{money(booked.total)}</dd>
            </>
          )}
          {budget !== null && (
            <>
              <dt className="text-muted-foreground">
                {used > budget ? "Überschritten um" : "Übrig"}
              </dt>
              <dd>{money(Math.abs(budget - used))}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Nur für dich</dt>
          <dd>{money(summary.personal)}</dd>
        </dl>
        {summary.unconverted.length > 0 && (
          <p role="status" className="text-sm">
            {summary.unconverted.length === 1
              ? "1 Ausgabe in Fremdwährung hat keinen Kurs und fehlt"
              : `${summary.unconverted.length} Ausgaben in Fremdwährung haben keinen Kurs und fehlen`}{" "}
            in den Summen.
          </p>
        )}
        {booked.unconverted > 0 && (
          <p role="status" className="text-sm">
            {booked.unconverted === 1
              ? "1 Buchung in Fremdwährung hat keinen Kurs und fehlt"
              : `${booked.unconverted} Buchungen in Fremdwährung haben keinen Kurs und fehlen`}{" "}
            in den Summen.
          </p>
        )}
        <div>
          <FormDialog
            title="Neue Ausgabe"
            trigger="Neue Ausgabe"
            schema={expenseFormSchema}
            submitLabel="Ausgabe speichern"
            onSubmit={submit()}
          >
            {(errors) => fields(errors)}
          </FormDialog>
        </div>
      </section>

      {members.length > 1 && (
        <Settlement
          expenses={expenses}
          name={name}
          canShare={canShare}
          onRepay={repay}
          onChange={data.reload}
        />
      )}

      <Plan
        trip={trip}
        persons={members.length}
        spent={addByCategory(summary.sharedByCategory, booked.byCategory)}
        canEdit={canShare}
        onChange={data.reload}
      />

      {booked.items.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Gebucht">
          <h2>Gebucht</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {booked.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 p-3">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 font-medium break-words">
                    {item.title}
                  </span>
                  <span className="text-right">
                    {formatMoney(item.open, item.currency)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {categoryLabel(item.category)}. Aus den Buchungen.
                </p>
                {canShare && (
                  <div>
                    <FormDialog
                      title="Buchung als bezahlt eintragen"
                      trigger="Als bezahlt eintragen"
                      triggerLabel={`${item.title} als bezahlt eintragen`}
                      triggerProps={{ variant: "outline" }}
                      schema={expenseFormSchema}
                      submitLabel="Ausgabe speichern"
                      onSubmit={submit()}
                    >
                      {(errors) =>
                        fields(errors, undefined, {
                          bookingId: item.id,
                          amount: item.open,
                          currency: item.currency,
                          category: item.category,
                          description: item.title,
                        })
                      }
                    </FormDialog>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {costs.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Ausgaben erfasst.</p>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2>Ausgaben</h2>
            <ul className="divide-y rounded-xl border bg-card">
              {costs.map((expense) => {
                const editable =
                  expense.visibility === "shared"
                    ? canShare
                    : expense.createdBy === user.id;
                const title =
                  expense.description ?? categoryLabel(expense.category);
                return (
                  <li key={expense.id} className="flex flex-col gap-1 p-3">
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0 font-medium break-words">
                        {title}
                      </span>
                      <span className="text-right">
                        {formatInEuro(
                          expense.amount,
                          expense.currency,
                          expense.exchangeRate,
                        )}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(expense.date)}.{" "}
                      {categoryLabel(expense.category)}.{" "}
                      {expense.visibility === "private"
                        ? "Nur für dich."
                        : `Bezahlt von ${name(expense.paidBy)}.`}
                    </p>
                    {editable && (
                      <div className="flex gap-2">
                        <FormDialog
                          title="Ausgabe bearbeiten"
                          trigger="Bearbeiten"
                          triggerLabel={`${title} bearbeiten`}
                          triggerProps={{ variant: "outline" }}
                          schema={expenseFormSchema}
                          submitLabel="Änderungen speichern"
                          onSubmit={submit(expense)}
                        >
                          {(errors) => fields(errors, expense)}
                        </FormDialog>
                        <ConfirmButton
                          trigger="Löschen"
                          triggerLabel={`${title} löschen`}
                          triggerProps={{ variant: "ghost" }}
                          title="Ausgabe löschen?"
                          description={`„${title}“ verschwindet aus allen Summen.`}
                          confirmLabel="Ausgabe löschen"
                          onConfirm={async () => {
                            await deleteExpense(expense.id);
                            data.reload();
                          }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <Breakdown
            title="Je Tag"
            rows={summary.byDay.map(([day, value]) => [
              formatDate(day),
              money(value),
            ])}
          />
          {summary.byPerson.length > 0 && (
            <Breakdown
              title="Je Person"
              rows={summary.byPerson.map((p) => [
                name(p.userId),
                `bezahlt ${money(p.paid)}, Anteil ${money(p.owed)}`,
              ])}
            />
          )}
        </>
      )}
    </>
  );
}

/** Holt fehlende Kurse nach, für alles, was das Konto ändern darf. */
function useMissingRates(
  expenses: TripExpense[] | undefined,
  userId: string,
  canShare: boolean,
  done: () => void,
) {
  // Jedes Nachtragen lädt die Liste neu; kein Kurs darf doppelt geschrieben werden.
  const busy = useRef(false);
  useEffect(() => {
    const open = (expenses ?? []).filter(
      (e) =>
        e.currency !== HOME_CURRENCY &&
        e.exchangeRate === null &&
        (e.visibility === "shared" ? canShare : e.createdBy === userId),
    );
    if (open.length === 0 || busy.current) return;
    busy.current = true;
    void (async () => {
      let changed = false;
      for (const expense of open) {
        const rate = await getRate(expense.currency, expense.date);
        if (rate === null) continue;
        await setExpenseRate(expense.id, rate);
        changed = true;
      }
      busy.current = false;
      if (changed) done();
    })().catch(() => {
      busy.current = false;
    });
  }, [expenses, userId, canShare, done]);
}

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: [string, string][];
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2>{title}</h2>
      <table className="w-full max-w-md">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                {label}
              </th>
              <td className="py-2 text-right">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

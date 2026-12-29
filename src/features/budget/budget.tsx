"use client";

import { useEffect, useRef, useState } from "react";
import { Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Input } from "@/components/ui/input";
import {
  categoryLabel,
  EXPENSE_CATEGORIES,
  splitEvenly,
  summarize,
} from "@/domain/budget";
import { expenseSchema, type FieldErrors } from "@/domain/forms";
import { HOME_CURRENCY, keepRate } from "@/domain/rates";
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
import { listMembers } from "@/services/data/members";
import type { TripWithRole } from "@/services/data/trips";
import { getRate } from "@/services/rates/client";

type Members = Awaited<ReturnType<typeof listMembers>>;

export function Budget({ trip }: { trip: TripWithRole }) {
  const user = useUser();
  const data = useQuery(`budget:${trip.id}`, async () => ({
    expenses: await listExpenses(trip.id),
    members: await listMembers(trip.id),
  }));
  useMissingRates(
    data.data?.expenses,
    user.id,
    canOnTrip(trip.role, "trip:edit-content"),
    data.reload,
  );

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { expenses, members } = data.data;
  const canShare = canOnTrip(trip.role, "trip:edit-content");
  const summary = summarize(expenses, HOME_CURRENCY);
  const money = (value: number) => formatMoney(value, HOME_CURRENCY);
  const name = (id: string | null) =>
    members.find((m) => m.userId === id)?.name ?? "Ehemaliges Mitglied";

  const fields = (errors: FieldErrors, expense?: TripExpense) => (
    <ExpenseFields
      userId={user.id}
      members={members}
      canShare={canShare}
      expense={expense}
      errors={errors}
    />
  );
  const submit =
    (expense?: TripExpense) =>
    async (input: ReturnType<typeof expenseSchema.parse>) => {
      // Die Ankreuzfelder stehen neben dem Schema: mehrere mit gleichem Namen.
      const chosen = [
        ...document.querySelectorAll<HTMLInputElement>(
          "input[data-share]:checked",
        ),
      ].map((box) => box.value);
      const exchange_rate =
        keepRate(input, expense) ??
        (input.currency === HOME_CURRENCY
          ? null
          : await getRate(input.currency, input.spent_on));
      await saveExpense(
        trip.id,
        user.id,
        { ...input, exchange_rate },
        chosen.length ? splitEvenly(input.amount, chosen) : [],
        expense?.id,
      );
      data.reload();
    };

  return (
    <>
      <section className="flex flex-col gap-3">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
          <dt className="text-muted-foreground">Geplant</dt>
          <dd>
            {trip.budget === null ? "Nicht angegeben" : money(trip.budget)}
          </dd>
          <dt className="text-muted-foreground">Gemeinsam ausgegeben</dt>
          <dd>{money(summary.shared)}</dd>
          {trip.budget !== null && (
            <>
              <dt className="text-muted-foreground">
                {summary.shared > trip.budget ? "Überschritten um" : "Übrig"}
              </dt>
              <dd>{money(Math.abs(trip.budget - summary.shared))}</dd>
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
        <div>
          <FormDialog
            title="Neue Ausgabe"
            trigger="Neue Ausgabe"
            schema={expenseSchema}
            submitLabel="Ausgabe speichern"
            onSubmit={submit()}
          >
            {(errors) => fields(errors)}
          </FormDialog>
        </div>
      </section>

      {expenses.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Ausgaben erfasst.</p>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2>Ausgaben</h2>
            <ul className="divide-y rounded-xl border bg-card">
              {expenses.map((expense) => {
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
                          schema={expenseSchema}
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
            title="Je Kategorie"
            rows={summary.byCategory.map(([key, value]) => [
              categoryLabel(key),
              money(value),
            ])}
          />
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

const today = () => new Date().toLocaleDateString("sv");

function ExpenseFields({
  userId,
  members,
  canShare,
  expense,
  errors,
}: {
  userId: string;
  members: Members;
  canShare: boolean;
  expense?: TripExpense;
  errors: FieldErrors;
}) {
  // Geteiltes bleibt geteilt, die Datenbank lässt kein Zurück zu.
  const locked = expense?.visibility === "shared";
  const mayChangeVisibility =
    !expense || (!locked && expense.createdBy === userId);
  const [visibility, setVisibility] = useState(
    expense?.visibility ?? (canShare ? "shared" : "private"),
  );
  const [currency, setCurrency] = useState(expense?.currency ?? HOME_CURRENCY);
  const code = currency.trim().toUpperCase();
  const foreign = code !== HOME_CURRENCY;
  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Betrag" error={errors.amount}>
          <Input
            name="amount"
            inputMode="decimal"
            defaultValue={expense?.amount}
          />
        </Field>
        <Field label="Währung" error={errors.currency}>
          <Input
            name="currency"
            maxLength={3}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          />
        </Field>
      </div>
      {foreign ? (
        <Field
          label={`Kurs in ${HOME_CURRENCY}`}
          hint={`Wert einer Einheit ${code} in Euro. Leer lassen für den Kurs der Europäischen Zentralbank.`}
          error={errors.exchange_rate}
        >
          <Input
            name="exchange_rate"
            inputMode="decimal"
            defaultValue={expense?.exchangeRate ?? ""}
          />
        </Field>
      ) : (
        <input type="hidden" name="exchange_rate" value="" />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kategorie" error={errors.category}>
          <Select name="category" defaultValue={expense?.category ?? "other"}>
            {Object.entries(EXPENSE_CATEGORIES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Datum" error={errors.spent_on}>
          <Input
            name="spent_on"
            type="date"
            defaultValue={expense?.date ?? today()}
          />
        </Field>
      </div>
      <Field label="Wofür" error={errors.description}>
        <Input name="description" defaultValue={expense?.description ?? ""} />
      </Field>
      {mayChangeVisibility && canShare ? (
        <Field label="Sichtbar für">
          <Select
            name="visibility"
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as "shared" | "private")
            }
          >
            <option value="shared">Alle Mitglieder</option>
            <option value="private">Nur mich</option>
          </Select>
        </Field>
      ) : (
        <input type="hidden" name="visibility" value={visibility} />
      )}
      {visibility === "shared" ? (
        <>
          <Field label="Bezahlt von">
            <Select name="paid_by" defaultValue={expense?.paidBy ?? userId}>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          <fieldset>
            <legend className="text-sm font-medium">
              Gleich aufteilen auf
            </legend>
            {members.map((m) => (
              <label
                key={m.userId}
                className="flex min-h-11 items-center gap-2.5 text-sm md:min-h-9"
              >
                <input
                  type="checkbox"
                  data-share
                  value={m.userId}
                  defaultChecked={
                    expense
                      ? expense.shares.some((s) => s.userId === m.userId)
                      : true
                  }
                  className="size-5 accent-primary"
                />
                {m.name}
              </label>
            ))}
          </fieldset>
        </>
      ) : (
        <input type="hidden" name="paid_by" value={userId} />
      )}
    </>
  );
}

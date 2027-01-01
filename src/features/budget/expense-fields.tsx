"use client";

import { useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { Input } from "@/components/ui/input";
import {
  EXPENSE_CATEGORIES,
  SPLIT_MODES,
  splitEvenly,
  type Share,
  type SplitMode,
} from "@/domain/budget";
import type { FieldErrors } from "@/domain/forms";
import { HOME_CURRENCY } from "@/domain/rates";
import type { TripExpense } from "@/services/data/expenses";
import type { listMembers } from "@/services/data/members";

export type Members = Awaited<ReturnType<typeof listMembers>>;

export const today = () => new Date().toLocaleDateString("sv");

/** Betrag, Währung und bei Fremdwährung der Kurs. */
export function AmountFields({
  errors,
  amount,
  onAmount,
  currency: initial = HOME_CURRENCY,
  rate,
}: {
  errors: FieldErrors;
  amount: string;
  onAmount: (value: string) => void;
  currency?: string;
  rate?: number | null;
}) {
  const [currency, setCurrency] = useState(initial);
  const code = currency.trim().toUpperCase();
  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Betrag" error={errors.amount}>
          <Input
            name="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => onAmount(e.target.value)}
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
      {code !== HOME_CURRENCY ? (
        <Field
          label={`Kurs in ${HOME_CURRENCY}`}
          hint={`Wert einer Einheit ${code} in Euro. Leer lassen für den Kurs der Europäischen Zentralbank.`}
          error={errors.exchange_rate}
        >
          <Input
            name="exchange_rate"
            inputMode="decimal"
            defaultValue={rate ?? ""}
          />
        </Field>
      ) : (
        <input type="hidden" name="exchange_rate" value="" />
      )}
    </>
  );
}

function initialMode(shares: Share[]): SplitMode {
  if (shares.some((s) => s.percent !== null)) return "percent";
  if (shares.length === 0) return "equal";
  const total = shares.reduce((sum, s) => sum + Math.round(s.amount * 100), 0);
  const even = splitEvenly(
    total / 100,
    shares.map((s) => s.userId),
  ).map((s) => s.amount);
  const sorted = (values: number[]) => [...values].sort().join();
  return sorted(even) === sorted(shares.map((s) => s.amount))
    ? "equal"
    : "amount";
}

const number = (text: string) => Number(text.trim().replace(",", ".")) || 0;
const german = (value: number) => String(value).replace(".", ",");

/** Wer wie viel trägt. Der Stand geht als verstecktes Feld `split` mit. */
function SplitFields({
  members,
  shares,
  isNew,
  total,
}: {
  members: Members;
  shares: Share[];
  isNew: boolean;
  total: number;
}) {
  // Anteile ehemaliger Mitglieder bleiben sichtbar und gehen nicht verloren.
  const people = [
    ...members.map((m) => ({ userId: m.userId, name: m.name })),
    ...shares
      .filter((s) => !members.some((m) => m.userId === s.userId))
      .map((s) => ({ userId: s.userId, name: "Ehemaliges Mitglied" })),
  ];
  const [mode, setMode] = useState(() => initialMode(shares));
  const [checked, setChecked] = useState(
    () =>
      new Set(
        isNew ? people.map((p) => p.userId) : shares.map((s) => s.userId),
      ),
  );
  const [values, setValues] = useState<
    Record<"percent" | "amount", Record<string, string>>
  >(() => ({
    percent: Object.fromEntries(
      shares
        .filter((s) => s.percent !== null)
        .map((s) => [s.userId, german(s.percent!)]),
    ),
    amount: Object.fromEntries(shares.map((s) => [s.userId, german(s.amount)])),
  }));

  const entries = people
    .filter((p) => mode !== "equal" || checked.has(p.userId))
    .map((p) => ({
      userId: p.userId,
      value: mode === "equal" ? "" : (values[mode][p.userId] ?? ""),
    }));
  const sum = entries.reduce((s, e) => s + number(e.value), 0);
  const rest =
    Math.round(((mode === "percent" ? 100 : total) - sum) * 100) / 100;

  return (
    <>
      <Field label="Aufteilung">
        <Select
          value={mode}
          onChange={(e) => setMode(e.target.value as SplitMode)}
        >
          {Object.entries(SPLIT_MODES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <input
        type="hidden"
        name="split"
        value={JSON.stringify({ mode, entries })}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Aufteilen auf</legend>
        {people.map((p) =>
          mode === "equal" ? (
            <Checkbox
              key={p.userId}
              label={p.name}
              checked={checked.has(p.userId)}
              onChange={(e) => {
                const next = new Set(checked);
                if (e.target.checked) next.add(p.userId);
                else next.delete(p.userId);
                setChecked(next);
              }}
            />
          ) : (
            <label
              key={`${mode}-${p.userId}`}
              className="grid grid-cols-[1fr_7rem_1.5rem] items-center gap-2 text-sm"
            >
              <span className="min-w-0 break-words">{p.name}</span>
              <Input
                inputMode="decimal"
                value={values[mode][p.userId] ?? ""}
                onChange={(e) =>
                  setValues({
                    ...values,
                    [mode]: { ...values[mode], [p.userId]: e.target.value },
                  })
                }
              />
              <span aria-hidden>{mode === "percent" ? "%" : ""}</span>
            </label>
          ),
        )}
        {mode !== "equal" && (
          <p role="status" className="text-xs text-muted-foreground">
            {rest === 0
              ? "Vollständig verteilt."
              : `${rest > 0 ? "Noch offen" : "Zu viel"}: ${german(Math.abs(rest))}${mode === "percent" ? " %" : ""}`}
          </p>
        )}
      </fieldset>
    </>
  );
}

/** Bestätigte Buchung mit Preis, zu der eine Ausgabe gehören kann. */
export interface PayableBooking {
  id: string;
  title: string;
}

/** Vorbelegung, wenn eine Buchung als bezahlt eingetragen wird. */
export interface Prefill {
  bookingId: string;
  amount: number;
  currency: string;
  category: string;
  description: string;
}

export function ExpenseFields({
  userId,
  members,
  canShare,
  expense,
  bookings,
  prefill,
  errors,
}: {
  userId: string;
  members: Members;
  canShare: boolean;
  expense?: TripExpense;
  bookings: PayableBooking[];
  prefill?: Prefill;
  errors: FieldErrors;
}) {
  // Geteiltes bleibt geteilt, die Datenbank lässt kein Zurück zu.
  const locked = expense?.visibility === "shared";
  const mayChangeVisibility =
    !expense || (!locked && expense.createdBy === userId);
  const [visibility, setVisibility] = useState(
    expense?.visibility ?? (canShare ? "shared" : "private"),
  );
  const initial = expense ?? prefill;
  const [amount, setAmount] = useState(initial ? german(initial.amount) : "");
  const booked = expense?.bookingId ?? prefill?.bookingId ?? "";
  return (
    <>
      <AmountFields
        errors={errors}
        amount={amount}
        onAmount={setAmount}
        currency={initial?.currency}
        rate={expense?.exchangeRate}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kategorie" error={errors.category}>
          <Select name="category" defaultValue={initial?.category ?? "other"}>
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
        <Input
          name="description"
          defaultValue={expense?.description ?? prefill?.description ?? ""}
        />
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
          {bookings.length > 0 && (
            <Field
              label="Zahlung für Buchung"
              hint="Dann zählt der Betrag der Buchung nicht zusätzlich."
            >
              <Select name="booking_id" defaultValue={booked}>
                <option value="">Keine</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <SplitFields
            members={members}
            shares={expense?.shares ?? []}
            isNew={!expense}
            total={number(amount)}
          />
        </>
      ) : (
        <>
          <input type="hidden" name="paid_by" value={userId} />
          <input type="hidden" name="split" value="" />
        </>
      )}
    </>
  );
}

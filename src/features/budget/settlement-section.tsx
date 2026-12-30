"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { repaymentSchema } from "@/domain/forms";
import { HOME_CURRENCY } from "@/domain/rates";
import { settle, type Transfer } from "@/domain/settlement";
import { formatDate, formatInEuro, formatMoney } from "@/lib/format";
import { deleteExpense, type TripExpense } from "@/services/data/expenses";
import { AmountFields, today } from "./expense-fields";

/** Wer wem etwas schuldet. Steht nur hier, in keiner Übersicht. */
export function Settlement({
  expenses,
  name,
  canShare,
  onRepay,
  onChange,
}: {
  expenses: TripExpense[];
  name: (id: string | null) => string;
  canShare: boolean;
  onRepay: (
    transfer: Transfer,
    input: ReturnType<typeof repaymentSchema.parse>,
  ) => Promise<void>;
  onChange: () => void;
}) {
  const { transfers, skipped } = settle(expenses, HOME_CURRENCY);
  const repayments = expenses.filter((e) => e.isRepayment);
  const money = (value: number) => formatMoney(value, HOME_CURRENCY);
  const title = (id: string) => {
    const e = expenses.find((x) => x.id === id)!;
    return e.description ?? formatDate(e.date);
  };
  return (
    <section className="flex flex-col gap-3" aria-label="Abrechnung">
      <h2>Abrechnung</h2>
      {transfers.length === 0 ? (
        <p className="text-muted-foreground">Alles ausgeglichen.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {transfers.map((t) => (
            <li
              key={`${t.from}-${t.to}`}
              className="flex items-center justify-between gap-3 p-3"
            >
              <span className="min-w-0 break-words">
                {name(t.from)} schuldet {name(t.to)}{" "}
                <strong>{money(t.amount)}</strong>
              </span>
              {canShare && (
                <FormDialog
                  title="Rückzahlung festhalten"
                  trigger="Bezahlt"
                  triggerLabel={`${name(t.from)} an ${name(t.to)} bezahlt`}
                  triggerProps={{ variant: "outline" }}
                  schema={repaymentSchema}
                  submitLabel="Rückzahlung speichern"
                  onSubmit={(input) => onRepay(t, input)}
                >
                  {(errors) => (
                    <RepaymentFields errors={errors} amount={t.amount} />
                  )}
                </FormDialog>
              )}
            </li>
          ))}
        </ul>
      )}
      {skipped.length > 0 && (
        <p role="status" className="text-sm">
          Nicht abgerechnet, weil Kurs, Aufteilung oder zahlende Person fehlen
          oder nicht zum Betrag passen:{" "}
          {skipped.map((e) => title(e.id)).join(", ")}
        </p>
      )}
      {repayments.length > 0 && (
        <>
          <h3 className="text-sm font-medium">Rückzahlungen</h3>
          <ul className="divide-y rounded-xl border bg-card">
            {repayments.map((r) => {
              const label = `${name(r.paidBy)} an ${name(r.shares[0]?.userId ?? null)}`;
              return (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 p-3"
                >
                  <span className="min-w-0 break-words">
                    {formatDate(r.date)}. {label}:{" "}
                    {formatInEuro(r.amount, r.currency, r.exchangeRate)}
                  </span>
                  {canShare && (
                    <ConfirmButton
                      trigger="Löschen"
                      triggerLabel={`Rückzahlung ${label} löschen`}
                      triggerProps={{ variant: "ghost" }}
                      title="Rückzahlung löschen?"
                      description="Der Betrag gilt dann wieder als offen."
                      confirmLabel="Rückzahlung löschen"
                      onConfirm={async () => {
                        await deleteExpense(r.id);
                        onChange();
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function RepaymentFields({
  errors,
  amount: owed,
}: {
  errors: Record<string, string>;
  amount: number;
}) {
  const [amount, setAmount] = useState(owed.toFixed(2).replace(".", ","));
  return (
    <>
      <AmountFields errors={errors} amount={amount} onAmount={setAmount} />
      <Field label="Datum" error={errors.spent_on}>
        <Input name="spent_on" type="date" defaultValue={today()} />
      </Field>
    </>
  );
}

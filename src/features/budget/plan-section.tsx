"use client";

import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { categoryLabel, EXPENSE_CATEGORIES } from "@/domain/budget";
import {
  comparePlan,
  perPersonPerWeek,
  plannedTotal,
  PRICE_LEVEL_LABELS,
  priceLevel,
  type PriceLevel,
  readBudgetPlan,
} from "@/domain/budget-plan";
import { budgetPlanSchema } from "@/domain/forms";
import { HOME_CURRENCY } from "@/domain/rates";
import { formatMoney } from "@/lib/format";
import { setBudgetPlan, type TripWithRole } from "@/services/data/trips";

const money = (value: number) => formatMoney(value, HOME_CURRENCY);
const signed = (value: number) => `${value > 0 ? "+" : ""}${money(value)}`;

function PriceLevelSign({ level }: { level: PriceLevel }) {
  const label = `Preisniveau ${PRICE_LEVEL_LABELS[level]}`;
  return (
    <p className="text-sm">
      Preisniveau{" "}
      <span role="img" aria-label={label} title={label} className="font-medium">
        {"€".repeat(level)}
        <span className="opacity-30">{"€".repeat(3 - level)}</span>
      </span>
    </p>
  );
}

/** Plan gegen Ist je Kategorie, gezählt werden gemeinsame Ausgaben. */
export function Plan({
  trip,
  persons,
  spent,
  canEdit,
  onChange,
}: {
  trip: TripWithRole;
  persons: number;
  spent: [string, number][];
  canEdit: boolean;
  onChange: () => void;
}) {
  const plan = readBudgetPlan(trip.budget_plan);
  const planned = Object.keys(plan).length > 0;
  const rows = comparePlan(plan, spent);
  const total = plannedTotal(null, plan);
  const spentTotal =
    spent.reduce((sum, [, v]) => sum + Math.round(v * 100), 0) / 100;
  const budget = plannedTotal(
    trip.budget === null ? null : Number(trip.budget),
    plan,
  );
  const weekly =
    budget === null
      ? null
      : perPersonPerWeek(budget, persons, trip.start_date, trip.end_date);
  return (
    <section className="flex flex-col gap-3" aria-label="Kalkulation">
      <h2>{planned ? "Plan und Ausgaben je Kategorie" : "Je Kategorie"}</h2>
      {weekly !== null && <PriceLevelSign level={priceLevel(weekly)} />}
      {rows.length > 0 && (
        <table className="w-full max-w-xl text-sm">
          {planned && (
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 text-left font-normal">Kategorie</th>
                <th className="py-2 text-right font-normal">Geplant</th>
                <th className="py-2 text-right font-normal">Ausgegeben</th>
                <th className="py-2 text-right font-normal">Abweichung</th>
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row) => (
              <tr key={row.category} className="border-b">
                <th scope="row" className="py-2 pr-2 text-left font-normal">
                  {categoryLabel(row.category)}
                </th>
                {planned && (
                  <td className="py-2 text-right">
                    {row.planned === null ? "–" : money(row.planned)}
                  </td>
                )}
                <td className="py-2 text-right">{money(row.spent)}</td>
                {planned && (
                  <td className="py-2 text-right">
                    {row.difference === null ? "–" : signed(row.difference)}
                  </td>
                )}
              </tr>
            ))}
            {total !== null && (
              <tr className="font-medium">
                <th scope="row" className="py-2 pr-2 text-left">
                  Summe
                </th>
                <td className="py-2 text-right">{money(total)}</td>
                <td className="py-2 text-right">{money(spentTotal)}</td>
                <td className="py-2 text-right">
                  {signed(
                    (Math.round(spentTotal * 100) - Math.round(total * 100)) /
                      100,
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {canEdit && (
        <div>
          <FormDialog
            title="Budget planen"
            trigger={planned ? "Plan bearbeiten" : "Budget je Kategorie planen"}
            triggerProps={{ variant: "outline" }}
            schema={budgetPlanSchema}
            submitLabel="Plan speichern"
            onSubmit={async (input) => {
              await setBudgetPlan(trip.id, input);
              onChange();
            }}
          >
            {(errors) => (
              <>
                <p className="text-sm text-muted-foreground">
                  Euro für alle zusammen und die ganze Reise. Leere Kategorien
                  sind nicht geplant.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(EXPENSE_CATEGORIES).map(([key, label]) => (
                    <Field key={key} label={label} error={errors[key]}>
                      <Input
                        name={key}
                        inputMode="decimal"
                        defaultValue={plan[key as keyof typeof plan]
                          ?.toString()
                          .replace(".", ",")}
                      />
                    </Field>
                  ))}
                </div>
              </>
            )}
          </FormDialog>
        </div>
      )}
    </section>
  );
}

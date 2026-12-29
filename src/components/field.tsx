import { cloneElement, useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Beschriftetes Eingabefeld mit Hinweis und Fehlermeldung. Erwartet genau ein
 * Eingabeelement; es bekommt Kennung und Beschreibung.
 */
export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactElement<React.InputHTMLAttributes<HTMLElement>>;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p
          id={`${id}-note`}
          role={error ? "alert" : undefined}
          className={cn(
            error
              ? "text-sm text-destructive"
              : "text-xs text-muted-foreground",
          )}
        >
          {note}
        </p>
      )}
    </div>
  );
}

export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-lg border border-input bg-card px-2.5 text-base font-normal focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export function Checkbox({
  label,
  ...props
}: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-sm md:min-h-9">
      <input type="checkbox" className="size-5 accent-primary" {...props} />
      {label}
    </label>
  );
}

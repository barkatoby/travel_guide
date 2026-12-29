"use client";

import { useState } from "react";
import type { z } from "zod";
import { parseForm, type FieldErrors } from "@/domain/forms";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

type ButtonProps = React.ComponentProps<typeof Button>;

interface FormProps<S extends z.ZodType> {
  schema: S;
  onSubmit: (data: z.output<S>) => Promise<void>;
  submitLabel: string;
  children: (errors: FieldErrors) => React.ReactNode;
}

/** Formular mit Prüfung, Sperre während des Speicherns und Fehlermeldung. */
export function Form<S extends z.ZodType>({
  schema,
  onSubmit,
  submitLabel,
  children,
}: FormProps<S>) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = parseForm(schema, values);
    if (parsed.errors) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setErrors({ form: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {children(errors)}
      {errors.form && (
        <p role="alert" className="text-sm text-destructive">
          {errors.form}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Bitte warten …" : submitLabel}
      </Button>
    </form>
  );
}

/** Formular in einem Dialog, der sich nach dem Speichern schließt. */
export function FormDialog<S extends z.ZodType>({
  trigger,
  triggerProps,
  triggerLabel,
  title,
  onSubmit,
  ...form
}: FormProps<S> & {
  trigger: React.ReactNode;
  triggerProps?: ButtonProps;
  triggerLabel?: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button {...triggerProps} aria-label={triggerLabel} />}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <Form
          {...form}
          onSubmit={async (data) => {
            await onSubmit(data);
            setOpen(false);
          }}
        >
          {form.children}
        </Form>
      </DialogContent>
    </Dialog>
  );
}

/** Rückfrage vor allem, was sich nicht ohne Weiteres zurücknehmen lässt. */
export function ConfirmButton({
  trigger,
  triggerProps,
  triggerLabel,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  trigger: React.ReactNode;
  triggerProps?: ButtonProps;
  triggerLabel?: string;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button {...triggerProps} aria-label={triggerLabel} />}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button variant="destructive" onClick={confirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

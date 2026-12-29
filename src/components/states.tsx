import { Button } from "./ui/button";

export function Loading({ label = "Wird geladen …" }: { label?: string }) {
  return (
    <p role="status" className="animate-pulse py-10 text-muted-foreground">
      {label}
    </p>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: Error;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-4"
    >
      <p>{error.message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Erneut versuchen
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-input p-6">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  children,
  meta,
}: {
  title: string;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
      <div className="min-w-0">
        <h1 className="break-words">{title}</h1>
        {meta && <div className="mt-1 text-muted-foreground">{meta}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

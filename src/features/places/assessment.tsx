import { ConfirmButton } from "@/components/form-dialog";
import { formatDate } from "@/lib/format";
import { removeAssessment, type Place } from "@/services/data/places";

const reliability = (confidence: number) =>
  confidence >= 70 ? "hoch" : confidence >= 40 ? "mittel" : "niedrig";

export function Assessment({
  place,
  sources,
  editable,
  onRemoved,
}: {
  place: Place;
  /** Nur die Quellen der Recherche. */
  sources: {
    id: string;
    url: string;
    publisher: string | null;
    retrieved_at: string;
  }[];
  editable: boolean;
  onRemoved: () => void;
}) {
  // Nie ohne Quelle (Entwurf „Orte finden“).
  if (!place.research_summary || sources.length === 0) return null;
  return (
    <section
      aria-labelledby="assessment-title"
      className="flex max-w-prose flex-col gap-3"
    >
      <h2 id="assessment-title">Einschätzung aus dem Netz</h2>
      <p className="whitespace-pre-line">{place.research_summary}</p>
      <p className="text-sm text-muted-foreground">
        {[
          place.researched_at && `Stand ${formatDate(place.researched_at)}`,
          place.confidence !== null &&
            `Verlässlichkeit: ${reliability(place.confidence)}`,
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      <ul className="text-sm">
        {sources.map((source) => (
          <li key={source.id}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all underline"
            >
              {source.publisher || source.url}
            </a>
            , abgerufen am {formatDate(source.retrieved_at)}
          </li>
        ))}
      </ul>
      {editable && (
        <div>
          <ConfirmButton
            trigger="Einschätzung entfernen"
            triggerProps={{ variant: "ghost" }}
            title="Einschätzung entfernen?"
            description="Text, Datum und Quellen der Recherche werden gelöscht."
            confirmLabel="Entfernen"
            onConfirm={async () => {
              await removeAssessment(place.id);
              onRemoved();
            }}
          />
        </div>
      )}
    </section>
  );
}

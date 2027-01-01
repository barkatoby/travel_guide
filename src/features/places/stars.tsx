import { Star } from "lucide-react";
import type { Rating } from "@/domain/sights";

const NUMBERS = [1, 2, 3, 4, 5];
const filled = "size-4 fill-signal text-signal";
const empty = "size-4 text-muted-foreground";

export const ratingSource = (rating: Rating | null) =>
  !rating
    ? "noch nicht bewertet"
    : rating.own
      ? "deine Wertung"
      : "Einschätzung von Claude";

export function Stars({ rating }: { rating: Rating | null }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <span
        role="img"
        aria-label={rating ? `${rating.stars} von 5 Sternen` : "Keine Sterne"}
        className="flex"
      >
        {NUMBERS.map((n) => (
          <Star
            key={n}
            aria-hidden
            className={rating && n <= rating.stars ? filled : empty}
          />
        ))}
      </span>
      <span className="text-xs text-muted-foreground">
        {ratingSource(rating)}
      </span>
    </span>
  );
}

/** Eigene Sterne vergeben. */
export function StarInput({
  rating,
  disabled,
  onRate,
}: {
  rating: Rating | null;
  disabled: boolean;
  onRate: (stars: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <div role="group" aria-label="Deine Sterne" className="flex">
        {NUMBERS.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} von 5 Sternen vergeben`}
            aria-pressed={!!rating?.own && rating.stars === n}
            disabled={disabled}
            onClick={() => onRate(n)}
            className="flex size-11 items-center justify-center"
          >
            <Star
              aria-hidden
              className={`size-7 ${rating && n <= rating.stars ? "fill-signal text-signal" : "text-muted-foreground"}`}
            />
          </button>
        ))}
      </div>
      <span className="text-sm text-muted-foreground">
        {ratingSource(rating)}
      </span>
    </div>
  );
}

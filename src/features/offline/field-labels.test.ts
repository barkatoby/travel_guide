import { describe, expect, it } from "vitest";
import { FIELD_LABELS } from "./field-labels";

describe("Konfliktanzeige", () => {
  it("benennt die Felder einer Einschätzung", () => {
    for (const field of [
      "research_summary",
      "researched_at",
      "confidence",
      "verification_status",
    ]) {
      expect(FIELD_LABELS[field]).toBeTruthy();
    }
  });
});

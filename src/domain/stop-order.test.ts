import { describe, expect, it } from "vitest";
import { dropStop } from "./stop-order";

describe("Stopp ablegen", () => {
  it("verschiebt innerhalb eines Tages", () => {
    expect(dropStop(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(dropStop(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });

  it("nimmt einen Stopp aus einem anderen Tag auf", () => {
    expect(dropStop(["a", "b"], "x", 1)).toEqual(["a", "x", "b"]);
    expect(dropStop([], "x", 0)).toEqual(["x"]);
  });

  it("meldet, wenn alles bleibt", () => {
    expect(dropStop(["a", "b", "c"], "b", 1)).toBeNull();
  });
});

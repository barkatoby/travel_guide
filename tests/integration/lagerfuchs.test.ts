/** Der Lagerfuchs liest fremde Webseiten und liefert Dateien für die App. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResearchFile } from "../../src/domain/research-file";

const read = (name: string) =>
  readFileSync(`.claude/agents/${name}.md`, "utf8");
const frontmatter = (text: string) => text.split("---")[1];
const agent = read("lagerfuchs");

describe("Agent Lagerfuchs", () => {
  it("läuft mit derselben Sperre und denselben Werkzeugen", () => {
    const rules = (name: string) =>
      frontmatter(read(name)).replace(/^(name|description):.*$/gm, "");
    expect(rules("lagerfuchs").trim()).toBe(
      rules("reiseblog-auswerter").trim(),
    );
  });

  it("zeigt eine Beispieldatei, die die App annimmt", () => {
    const example = agent.match(/```json\n([\s\S]*?)```/)![1];
    const { entries, invalid } = parseResearchFile(example);
    expect(invalid).toEqual([]);
    expect(entries[0]).toMatchObject({ category: "camping", wild_spot: true });
  });
});

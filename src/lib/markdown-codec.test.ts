import { describe, expect, it } from "vitest";
import { parseRecord, recordFilename, serializeRecord } from "./markdown-codec";

describe("Markdown codec", () => {
  it("round trips a readable wish and preserves unknown metadata", () => {
    const wish = { id: "wish-123", title: "Japan / spring", description: "Flights and food.", targetAmount: 4200, currentAmount: 1350, imageUrl: "../assets/japan.jpg", priority: "Medium", coreWish: true } as const;
    const text = serializeRecord("wish", wish, { tags: ["moneyduck", "travel"] });
    expect(text).toContain("# Japan / spring");
    const parsed = parseRecord("wish", text);
    expect(parsed.record).toEqual(wish);
    expect(parsed.extra.tags).toEqual(["moneyduck", "travel"]);
  });

  it("rejects malformed frontmatter", () => {
    expect(() => parseRecord("wish", "# no frontmatter")).toThrow(/frontmatter/i);
  });

  it("creates safe collision-resistant filenames", () => {
    expect(recordFilename("Japan / spring", "wish-123")).toBe("Japan spring--wish-123.md");
  });
});

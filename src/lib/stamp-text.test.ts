import { describe, expect, it } from "vitest";
import { activeTextLines, customizationLines, DEFAULT_TEXT_SIZE, TEXT_SIZES, textSize, preferredTextSize, fitTextScale, alignment, largestFittingSize, lineLayout, normalizeLine } from "./stamp-text";
import { buildOrderMessage, cartTotals, type CartItem } from "./catalog";

const defaults = { alignment: "center", bold: false, tracking: 0, nudge: 0, spaceAbove: 0 };
const delivery = { name: "Test", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" };

describe("stamp text lines", () => {
  it("supports six lines and ignores anything beyond six", () => {
    const lines = Array.from({ length: 7 }, (_, i) => ({ text: `Text ${i + 1}`, size: 16 }));
    expect(activeTextLines(lines).map((line) => line.text)).toEqual(["Text 1", "Text 2", "Text 3", "Text 4", "Text 5", "Text 6"]);
  });
  it("allows any line to be blank including the first and all six", () => {
    expect(activeTextLines([{ text: " ", size: 8 }, { text: " Only text ", size: 16 }])).toEqual([{ ...defaults, text: "Only text", size: 16, lineNumber: 2 }]);
    expect(activeTextLines(Array.from({ length: 6 }, () => ({ text: "", size: 12 })))).toEqual([]);
  });
  it("offers every even size from 2 through 40 and defaults each unspecified line to 12", () => {
    expect(TEXT_SIZES).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]);
    expect(DEFAULT_TEXT_SIZE).toBe(12);
    expect(activeTextLines(Array.from({ length: 6 }, () => ({ text: "Default" }))).map((line) => line.size)).toEqual([12, 12, 12, 12, 12, 12]);
  });
  it("reads numeric dropdown values and defaults invalid values to 12", () => {
    expect([2, "16", 40, 3, 42, "unknown", undefined].map(textSize)).toEqual([2, 16, 40, 12, 12, 12, 12]);
  });
  it("maps legacy Small to 8, Medium to 12, and Large to 16", () => {
    expect(["Small", "Medium", "Large"].map(textSize)).toEqual([8, 12, 16]);
  });
  it("keeps long inscriptions as a single unmodified line", () => {
    const text = "A VERY LONG COMPANY NAME WITH MANY WORDS 1234567890";
    expect(activeTextLines([{ text, size: 40 }])).toEqual([{ ...defaults, text, size: 40, lineNumber: 1 }]);
  });
  it("reads both older text-only and family-based carts using 12 and default per-line spacing", () => {
    expect(customizationLines({ text: "ACME", secondLine: " / Delhi" })).toEqual([{ ...defaults, text: "ACME", size: 12, lineNumber: 1 }, { ...defaults, text: "Delhi", size: 12, lineNumber: 3 }]);
    expect(customizationLines({ text: "", secondLine: "", lines: [{ text: "ACME", font: "Lora" }] })).toEqual([{ ...defaults, text: "ACME", size: 12, lineNumber: 1 }]);
  });
  it("includes nonempty text and its size with original numbering without changing totals", () => {
    const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 2, customization: { text: "", secondLine: "", size: "Medium", lines: [{ text: "", size: 8 }, { text: "ACME", size: 16 }, { text: "Delhi", size: 12 }] } };
    const message = buildOrderMessage([item], delivery, "IW-TEST", "Thanks");
    expect(message).toContain("Line 2: ACME (Size 16, Regular, Center, Tracking 0%, Nudge 0%, Space above 0%)");
    expect(message).toContain("Line 3: Delhi (Size 12, Regular, Center, Tracking 0%, Nudge 0%, Space above 0%)");
    expect(message).not.toContain("Line 1");
    expect(cartTotals([item])).toEqual({ quantity: 2, total: 698 });
  });
  it("keeps size 12 at the original Medium scale, with 6 half and 24 double", () => {
    expect(preferredTextSize(12, 1, 0.5)).toBeCloseTo(0.24);
    expect(preferredTextSize(6, 1, 0.5)).toBeCloseTo(0.12);
    expect(preferredTextSize(24, 1, 0.5)).toBeCloseTo(0.48);
    expect(preferredTextSize(2, 1, 0.5)).toBeCloseTo(0.04);
    expect(preferredTextSize(40, 1, 0.5)).toBeCloseTo(0.8);
  });
  it("shrinks oversized numeric lettering to the same safe row height", () => {
    const requested = preferredTextSize(40, 1, 1 / 6);
    const scale = fitTextScale(1, requested, 2, 0.8 / 6);
    expect(scale).toBeLessThan(1);
    expect(requested * scale).toBeCloseTo(0.8 / 6);
  });
  it("fits measured text inside both face width and row height without enlarging it", () => {
    expect(fitTextScale(10, 1, 2, 0.4)).toBe(0.2);
    expect(fitTextScale(1, 2, 2, 0.4)).toBe(0.2);
    expect(fitTextScale(1, 0.2, 2, 0.4)).toBe(1);
  });
  it("preserves line numbers and sizes when saved active lines are normalized again", () => {
    const lines = activeTextLines([{ text: "" }, { text: "ACME", size: 16 }]);
    expect(activeTextLines(lines)).toEqual([{ ...defaults, text: "ACME", size: 16, lineNumber: 2 }]);
  });
});

describe("professional stamp editor", () => {
  it("supports left, center and right with center as the legacy default", () => {
    expect(["left", "center", "right", "invalid", undefined].map(alignment)).toEqual(["left", "center", "right", "center", "center"]);
    expect(normalizeLine({ text: "Legacy" }).alignment).toBe("center");
  });
  it("chooses the largest even size that fits, bounded by 2 and 40", () => {
    expect(largestFittingSize(12, 1.5)).toBe(18);
    expect(largestFittingSize(12, 1.49)).toBe(16);
    expect(largestFittingSize(12, 5)).toBe(40);
    expect(largestFittingSize(40, 0.01)).toBe(2);
  });
  it("keeps six nudged rows separate and within the face at both spacing limits", () => {
    for (const gap of [0.6, 1, 1.4]) {
      const rows = Array.from({ length: 6 }, (_, i) => lineLayout(6, i, 1.12, 1.12, true, gap, i % 2 ? 10 : -10));
      rows.forEach((row, i) => {
        expect(Math.abs(row.y) + row.rowHeight / 2).toBeLessThanOrEqual(0.56);
        expect((row.width / 2) ** 2 + (Math.abs(row.y) + row.rowHeight / 2) ** 2).toBeCloseTo(0.56 ** 2);
        const next = rows[i + 1];
        if (next) expect(row.y - row.rowHeight / 2).toBeGreaterThan(next.y + next.rowHeight / 2);
      });
    }
  });
  it("normalizes bounded tracking, nudge and per-line space above while preserving bold", () => {
    expect(normalizeLine({ text: "ACME", alignment: "right", bold: true, tracking: 90, nudge: -50, spaceAbove: 150 })).toEqual({ text: "ACME", size: 12, lineNumber: 1, alignment: "right", bold: true, tracking: 20, nudge: -10, spaceAbove: 100 });
    expect(normalizeLine({ text: "ACME", spaceAbove: -20 }).spaceAbove).toBe(0);
    expect(normalizeLine({ text: "ACME", spaceAbove: 35 }).spaceAbove).toBe(35);
  });
  it("keeps six rows separate and inside a round face with maximum per-line spacing and nudges", () => {
    for (const gap of [0.6, 1, 1.4]) {
      const spaces = [100, 35, 70, 100, 45, 90];
      const nudges = [-10, 10, -10, 10, -10, 10];
      const rows = spaces.map((space, i) => lineLayout(6, i, 1.12, 1.12, true, gap, nudges[i], space, spaces, nudges));
      rows.forEach((row, i) => {
        expect(Math.abs(row.y) + row.rowHeight / 2).toBeLessThanOrEqual(0.560001);
        expect((row.width / 2) ** 2 + (Math.abs(row.y) + row.rowHeight / 2) ** 2).toBeCloseTo(0.56 ** 2);
        const next = rows[i + 1];
        if (next) expect(row.y - row.rowHeight / 2).toBeGreaterThan(next.y + next.rowHeight / 2);
      });
    }
  });
  it("includes each line's settings and space above in orders, skipping blank line 1", () => {
    const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 1, customization: { text: "", secondLine: "", size: "Medium", lineSpacing: 1.2, lines: [{ text: "" }, { text: "ACME", size: 16, alignment: "center", bold: true, tracking: 4, nudge: 2, spaceAbove: 35 }] } };
    const message = buildOrderMessage([item], delivery, "IW-TEST", "Thanks");
    expect(message).toContain("Line 2: ACME (Size 16, Bold, Center, Tracking 4%, Nudge 2%, Space above 35%)");
    expect(message).toContain("Line spacing: 120%");
    expect(message).not.toContain("Line 1:");
  });
});

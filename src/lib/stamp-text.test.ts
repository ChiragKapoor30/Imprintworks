import { describe, expect, it } from "vitest";
import { activeTextLines, customizationLines, DEFAULT_TEXT_SIZE, TEXT_SIZES, textSize, preferredTextSize, fitTextScale } from "./stamp-text";
import { buildOrderMessage, cartTotals, type CartItem } from "./catalog";

describe("stamp text lines", () => {
  it("supports six lines and ignores anything beyond six", () => {
    const lines = Array.from({ length: 7 }, (_, i) => ({ text: `Text ${i + 1}`, size: 16 }));
    expect(activeTextLines(lines).map((line) => line.text)).toEqual(["Text 1", "Text 2", "Text 3", "Text 4", "Text 5", "Text 6"]);
  });
  it("allows any line to be blank including the first and all six", () => {
    expect(activeTextLines([{ text: " ", size: 8 }, { text: " Only text ", size: 16 }])).toEqual([{ text: "Only text", size: 16, lineNumber: 2 }]);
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
    expect(activeTextLines([{ text, size: 40 }])).toEqual([{ text, size: 40, lineNumber: 1 }]);
  });
  it("reads both older text-only and family-based carts using 12", () => {
    expect(customizationLines({ text: "ACME", secondLine: " / Delhi" })).toEqual([{ text: "ACME", size: 12, lineNumber: 1 }, { text: "Delhi", size: 12, lineNumber: 3 }]);
    expect(customizationLines({ text: "", secondLine: "", lines: [{ text: "ACME", font: "Lora" }] })).toEqual([{ text: "ACME", size: 12, lineNumber: 1 }]);
  });
  it("includes nonempty text and its size with original numbering without changing totals", () => {
    const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 2, customization: { text: "", secondLine: "", size: "Medium", lines: [{ text: "", size: 8 }, { text: "ACME", size: 16 }, { text: "Delhi", size: 12 }] } };
    const message = buildOrderMessage([item], { name: "Test", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" }, "IW-TEST", "Thanks");
    expect(message).toContain("Line 2 (Size 16): ACME");
    expect(message).toContain("Line 3 (Size 12): Delhi");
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
    expect(activeTextLines(lines)).toEqual([{ text: "ACME", size: 16, lineNumber: 2 }]);
  });
});
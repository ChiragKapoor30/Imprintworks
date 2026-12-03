import { describe, expect, it } from "vitest";
import { activeTextLines, customizationLines, DEFAULT_TEXT_SIZE, TEXT_SIZES, preferredTextSize, fitTextScale } from "./stamp-text";
import { buildOrderMessage, cartTotals, type CartItem } from "./catalog";

describe("stamp text lines", () => {
  it("supports six lines and ignores anything beyond six", () => {
    const lines = Array.from({ length: 7 }, (_, i) => ({ text: `Text ${i + 1}`, size: "Large" }));
    expect(activeTextLines(lines).map((line) => line.text)).toEqual(["Text 1", "Text 2", "Text 3", "Text 4", "Text 5", "Text 6"]);
  });
  it("allows any line to be blank including the first and all six", () => {
    expect(activeTextLines([{ text: " ", size: "Small" }, { text: " Only text ", size: "Large" }])).toEqual([{ text: "Only text", size: "Large", lineNumber: 2 }]);
    expect(activeTextLines(Array.from({ length: 6 }, () => ({ text: "", size: "Medium" })))).toEqual([]);
  });
  it("offers Small, Medium and Large with every unspecified line defaulting to Medium", () => {
    expect(TEXT_SIZES).toEqual(["Small", "Medium", "Large"]);
    expect(DEFAULT_TEXT_SIZE).toBe("Medium");
    expect(activeTextLines([{ text: "Small", size: "Small" }, { text: "Large", size: "Large" }, { text: "Default", size: "unknown" }]).map((line) => line.size)).toEqual(["Small", "Large", "Medium"]);
  });
  it("keeps long inscriptions as a single unmodified line", () => {
    const text = "A VERY LONG COMPANY NAME WITH MANY WORDS 1234567890";
    expect(activeTextLines([{ text, size: "Large" }])).toEqual([{ text, size: "Large", lineNumber: 1 }]);
  });
  it("reads both older text-only and family-based carts using Medium", () => {
    expect(customizationLines({ text: "ACME", secondLine: " / Delhi" })).toEqual([{ text: "ACME", size: "Medium", lineNumber: 1 }, { text: "Delhi", size: "Medium", lineNumber: 3 }]);
    expect(customizationLines({ text: "", secondLine: "", lines: [{ text: "ACME", font: "Lora" }] })).toEqual([{ text: "ACME", size: "Medium", lineNumber: 1 }]);
  });
  it("includes nonempty text and its size with original numbering without changing totals", () => {
    const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 2, customization: { text: "", secondLine: "", size: "Medium", lines: [{ text: "", size: "Small" }, { text: "ACME", size: "Large" }, { text: "Delhi", size: "Medium" }] } };
    const message = buildOrderMessage([item], { name: "Test", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" }, "IW-TEST", "Thanks");
    expect(message).toContain("Line 2 (Large): ACME");
    expect(message).toContain("Line 3 (Medium): Delhi");
    expect(message).not.toContain("Line 1");
    expect(cartTotals([item])).toEqual({ quantity: 2, total: 698 });
  });
  it("uses progressively larger preferred lettering for Small, Medium and Large", () => {
    const sizes = TEXT_SIZES.map((size) => preferredTextSize(size, 1, 0.5));
    expect(sizes[0]).toBeCloseTo(0.168);
    expect(sizes[1]).toBeCloseTo(0.24);
    expect(sizes[2]).toBeCloseTo(0.324);
  });
  it("fits measured text inside both face width and row height without enlarging it", () => {
    expect(fitTextScale(10, 1, 2, 0.4)).toBe(0.2);
    expect(fitTextScale(1, 2, 2, 0.4)).toBe(0.2);
    expect(fitTextScale(1, 0.2, 2, 0.4)).toBe(1);
  });
  it("preserves line numbers and sizes when saved active lines are normalized again", () => {
    const lines = activeTextLines([{ text: "" }, { text: "ACME", size: "Large" }]);
    expect(activeTextLines(lines)).toEqual([{ text: "ACME", size: "Large", lineNumber: 2 }]);
  });
});
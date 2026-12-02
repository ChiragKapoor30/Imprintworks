import { describe, expect, it } from "vitest";
import { activeTextLines, customizationLines, DEFAULT_STAMP_FONT, STAMP_FONTS } from "./stamp-text";
import { buildOrderMessage, cartTotals, type CartItem } from "./catalog";

describe("stamp text lines", () => {
  it("supports six lines and ignores anything beyond six", () => {
    const lines = Array.from({ length: 7 }, (_, i) => ({ text: `Text ${i + 1}`, font: "Lora" }));
    expect(activeTextLines(lines).map((line) => line.text)).toEqual(["Text 1", "Text 2", "Text 3", "Text 4", "Text 5", "Text 6"]);
  });
  it("allows any line to be blank including the first and all six", () => {
    expect(activeTextLines([{ text: " ", font: "Anton" }, { text: " Only text ", font: "Lora" }])).toEqual([{ text: "Only text", font: "Lora" }]);
    expect(activeTextLines(Array.from({ length: 6 }, () => ({ text: "", font: "Manrope" })))).toEqual([]);
  });
  it("retains each selected font and supplies a consistent default", () => {
    expect(STAMP_FONTS).toHaveLength(7);
    expect(DEFAULT_STAMP_FONT).toBe("Manrope");
    expect(activeTextLines([{ text: "Script", font: "Dancing Script" }, { text: "Default", font: "unknown" }])).toEqual([{ text: "Script", font: "Dancing Script" }, { text: "Default", font: "Manrope" }]);
  });
  it("keeps long inscriptions as a single unmodified line", () => {
    const text = "A VERY LONG COMPANY NAME WITH MANY WORDS 1234567890";
    expect(activeTextLines([{ text, font: "Roboto Mono" }])).toEqual([{ text, font: "Roboto Mono" }]);
  });
  it("reads legacy cart text using the default font", () => {
    expect(customizationLines({ text: "ACME", secondLine: " / Delhi" })).toEqual([{ text: "ACME", font: "Manrope" }, { text: "Delhi", font: "Manrope" }]);
  });
  it("includes nonempty text and its font in order details without changing totals", () => {
    const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 2, customization: { text: "", secondLine: "", size: "Medium", lines: [{ text: "", font: "Anton" }, { text: "ACME", font: "Lora" }, { text: "Delhi", font: "Roboto Mono" }] } };
    const message = buildOrderMessage([item], { name: "Test", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" }, "IW-TEST", "Thanks");
    expect(message).toContain("Line 1 (Lora): ACME");
    expect(message).toContain("Line 2 (Roboto Mono): Delhi");
    expect(message).not.toContain("Anton");
    expect(message).not.toContain("Line 3");
    expect(cartTotals([item])).toEqual({ quantity: 2, total: 698 });
  });
});
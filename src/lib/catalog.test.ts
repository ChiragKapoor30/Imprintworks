import { describe, it, expect } from "vitest";
import { cartTotals, priceForSize, whatsappUrl, buildOrderMessage, type CartItem } from "./catalog";

const item: CartItem = { key: "a", productId: "p", productName: "Stamp", unitPrice: 349, quantity: 2, customization: { text: "ACME", secondLine: "", lineCount: 1, size: "Medium" } };

describe("catalog rules", () => {
  it("totals price × quantity", () => {
    expect(cartTotals([item, { ...item, unitPrice: 100, quantity: 1 }])).toEqual({ quantity: 3, total: 798 });
  });
  it("uses size price, falling back to base", () => {
    const p = { base_price: 249, price_options: { sizes: [{ label: "Medium", price: 349 }] } };
    expect(priceForSize(p, "Medium")).toBe(349);
    expect(priceForSize(p, "Other")).toBe(249);
  });
  it("strips non-digits from WhatsApp number", () => {
    expect(whatsappUrl("+91 98765-43210", "hi")).toBe("https://wa.me/919876543210?text=hi");
  });
  it("includes reference and total in message", () => {
    const m = buildOrderMessage([item], { name: "A", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" }, "IW-1", "Thanks");
    expect(m).toContain("IW-1");
    expect(m).toContain("698");
  });
  it("includes the selected line count in the order message", () => {
    const threeLineItem = { ...item, customization: { ...item.customization, lineCount: 3, secondLine: "Floor 2 / Reception" } };
    const message = buildOrderMessage([threeLineItem], { name: "A", phone: "1", address: "x", city: "c", state: "s", postal: "1", notes: "" }, "IW-2", "Thanks");
    expect(message).toContain("Text (3 lines): ACME / Floor 2 / Reception");
  });
});

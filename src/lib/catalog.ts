import { customizationLines, lineDescription, lineSpacing, type TextLine } from "./stamp-text";

export type SizeOption = { label: string; price: number };
export type Customization = {
  text: string;
  secondLine: string;
  lineCount?: number | undefined;
  lines?: TextLine[] | undefined;
  lineSpacing?: number;
  size: string;
  shape?: string | undefined;
  color?: string | undefined;
  material?: string | undefined;
  mounting?: string | undefined;
};
export type CartItem = {
  key: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  customization: Customization;
};
export type Product = {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  base_price: number;
  price_options: { sizes: SizeOption[] };
  customization_options: { shapes?: string[]; inkColors?: string[]; textColors?: string[]; bodyColors?: string[]; materials?: string[]; finishes?: string[]; mounting?: string[] };
  category_id: string;
  product_categories?: { name: string; slug: string } | null;
};

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function priceForSize(product: Pick<Product, "base_price" | "price_options">, size: string) {
  const match = product.price_options?.sizes?.find((s) => s.label === size);
  return match ? Number(match.price) : Number(product.base_price);
}

export function cartTotals(items: CartItem[]) {
  return items.reduce(
    (acc, i) => ({ quantity: acc.quantity + i.quantity, total: acc.total + i.unitPrice * i.quantity }),
    { quantity: 0, total: 0 },
  );
}

export type Delivery = { name: string; phone: string; address: string; city: string; state: string; postal: string; notes: string };

export function buildOrderMessage(items: CartItem[], d: Delivery, reference: string, closing: string) {
  const lines = [`New order enquiry ${reference}`, ""];
  items.forEach((i, n) => {
    const c = i.customization;
    lines.push(`${n + 1}. ${i.productName} × ${i.quantity} — ${inr(i.unitPrice * i.quantity)}`);
    const textLines = customizationLines(c);
    if (textLines.length) {
      lines.push(`   Text (${textLines.length} lines): ${textLines.map((line) => line.text).join(" / ")}`);
      textLines.forEach((line) => lines.push(`   ${lineDescription(line)}`));
      lines.push(`   Line spacing: ${Math.round(lineSpacing(c.lineSpacing) * 100)}%`);
    }
    const extras = [c.size, c.shape, c.material, c.color, c.mounting].filter(Boolean).join(", ");
    if (extras) lines.push(`   Options: ${extras}`);
  });
  const t = cartTotals(items);
  lines.push("", `Estimated total: ${inr(t.total)} (${t.quantity} items)`, "");
  lines.push(`Name: ${d.name}`, `Phone: ${d.phone}`, `Address: ${d.address}, ${d.city}, ${d.state} ${d.postal}`);
  if (d.notes) lines.push(`Notes: ${d.notes}`);
  lines.push("", closing);
  return lines.join("\n");
}

export function whatsappUrl(number: string, message: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function isPlate(slug?: string) {
  return !!slug && slug.includes("nameplate");
}

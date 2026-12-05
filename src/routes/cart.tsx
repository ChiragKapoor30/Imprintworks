import type * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { settingsQuery } from "@/lib/queries";
import { buildOrderMessage, cartTotals, inr, whatsappUrl, type Delivery } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";
import { customizationLines, lineDescription, lineSpacing } from "@/lib/stamp-text";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — Imprint Works" },
      { name: "description", content: "Review your customized items and send your order on WhatsApp." },
      { property: "og:title", content: "Your cart — Imprint Works" },
      { property: "og:description", content: "Review and send your custom order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

const empty: Delivery = { name: "", phone: "", address: "", city: "", state: "", postal: "", notes: "" };

function CartPage() {
  const { items, remove, setQty, clear } = useCart();
  const { data: settings } = useQuery(settingsQuery);
  const [d, setD] = useState<Delivery>(empty);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ ref: string; msg: string; url: string | null } | null>(null);
  const t = cartTotals(items);
  const num = (settings?.whatsapp_business_number ?? "").replace(/\D/g, "");
  const waOn = settings?.whatsapp_visible !== false && num.length >= 10;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data: ref, error } = await supabase.rpc("create_guest_enquiry", {
      p_customer_name: d.name, p_customer_phone: d.phone, p_customer_email: "", p_delivery_address: d.address,
      p_city: d.city, p_state: d.state, p_postal_code: d.postal, p_special_instructions: d.notes,
      p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity, customization: i.customization })),
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    const msg = buildOrderMessage(items, d, ref as string, settings?.default_order_message ?? "");
    const url = waOn ? whatsappUrl(num, msg) : null;
    setDone({ ref: ref as string, msg, url });
    clear();
    if (url) window.open(url, "_blank", "noopener");
  };

  if (done) return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-display text-4xl">Enquiry saved — {done.ref}</h1>
      <p className="mt-3 text-muted-foreground">
        {done.url ? "WhatsApp should open with your order. Press send there so we receive it." : "We've saved your enquiry and will contact you on your phone number to confirm the quote."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {done.url && <Button asChild><a href={done.url} target="_blank" rel="noopener noreferrer">Open WhatsApp again</a></Button>}
        <Button variant="outline" onClick={() => { navigator.clipboard.writeText(done.msg); toast.success("Order details copied"); }}>Copy order details</Button>
      </div>
      <pre className="mt-6 whitespace-pre-wrap rounded-md border border-border bg-card p-4 text-sm">{done.msg}</pre>
      <Link to="/" className="mt-6 inline-block text-primary underline">Continue shopping</Link>
    </main>
  );

  if (!items.length) return (
    <main className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="font-display text-4xl">Your cart is empty</h1>
      <Link to="/" className="mt-6 inline-block text-primary underline">Browse the catalog</Link>
    </main>
  );

  const f = (k: keyof Delivery) => ({ value: d[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD({ ...d, [k]: e.target.value }) });

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1.3fr_1fr]">
      <section>
        <h1 className="font-display text-4xl">Your cart</h1>
        <ul className="mt-6 divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((i) => (
            <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-4 sm:flex sm:gap-4">
              <div className="col-span-2 min-w-0 flex-1 sm:col-span-1">
                <p className="font-medium">{i.productName}</p>
                {customizationLines(i.customization).map((line) => <p key={line.lineNumber} className="break-words text-sm text-muted-foreground">{lineDescription(line)}</p>)}
                <p className="text-xs text-muted-foreground">Line spacing: {Math.round(lineSpacing(i.customization.lineSpacing) * 100)}%</p>
                <p className="text-xs text-muted-foreground">{[i.customization.size, i.customization.shape, i.customization.material, i.customization.color, i.customization.mounting].filter(Boolean).join(" · ")}</p>
              </div>
              <Input type="number" min={1} max={99} className="w-20" value={i.quantity} onChange={(e) => setQty(i.key, Number(e.target.value) || 1)} aria-label="Quantity" />
              <div className="flex items-center gap-2"><p className="w-24 text-right font-semibold">{inr(i.unitPrice * i.quantity)}</p>
              <Button variant="ghost" size="icon" onClick={() => remove(i.key)} aria-label="Remove" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></Button></div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-right text-lg">Estimated total: <span className="font-semibold">{inr(t.total)}</span></p>
      </section>
      <form onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-card p-6">
        <h2 className="font-display text-2xl">Delivery details</h2>
        <div className="space-y-1"><Label>Full name</Label><Input required {...f("name")} /></div>
        <div className="space-y-1"><Label>Mobile number</Label><Input required type="tel" {...f("phone")} /></div>
        <div className="space-y-1"><Label>Address</Label><Input required {...f("address")} /></div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1"><Label>City</Label><Input required {...f("city")} /></div>
          <div className="space-y-1"><Label>State</Label><Input required {...f("state")} /></div>
          <div className="space-y-1"><Label>PIN</Label><Input required {...f("postal")} /></div>
        </div>
        <div className="space-y-1"><Label>Special instructions</Label><Textarea {...f("notes")} /></div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Saving…" : waOn ? "Order on WhatsApp" : "Send enquiry"}</Button>
        <p className="text-xs text-muted-foreground">No payment now. We confirm the final quote and delivery with you.</p>
      </form>
    </main>
  );
}

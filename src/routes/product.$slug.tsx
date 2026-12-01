import { createFileRoute, Link, notFound, useNavigate, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { productsQuery } from "@/lib/queries";
import { inr, isPlate, priceForSize } from "@/lib/catalog";
import { useCart } from "@/lib/cart";

const Preview3D = lazy(() => import("@/components/store/Preview3D"));

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ context, params }) => {
    const all = await context.queryClient.ensureQueryData(productsQuery);
    const p = all.find((x) => x.slug === params.slug);
    if (!p) throw notFound();
    return { name: p.name, desc: p.short_description };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} — Imprint Works` : "Product — Imprint Works" },
      { name: "description", content: loaderData?.desc ?? "Customize your product in 3D." },
      { property: "og:title", content: loaderData ? `${loaderData.name} — Imprint Works` : "Imprint Works" },
      { property: "og:description", content: loaderData?.desc ?? "Customize in 3D." },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => <div className="p-16 text-center">Product not found. <Link to="/" className="text-primary underline">Back to shop</Link></div>,
  component: ProductPage,
});

function Opt({ label, values, value, onChange }: { label: string; values?: string[] | undefined; value?: string | undefined; onChange: (v: string) => void }) {
  if (!values?.length) return null;
  return (
    <div>
      <Label className="mb-2 block">{label}</Label>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <button key={v} type="button" onClick={() => onChange(v)} className={`rounded-md border px-3 py-1.5 text-sm ${value === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"}`}>{v}</button>
        ))}
      </div>
    </div>
  );
}

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: all } = useSuspenseQuery(productsQuery);
  const p = all.find((x) => x.slug === slug)!;
  const o = p.customization_options ?? {};
  const plate = isPlate(p.product_categories?.slug) || !!o.materials;
  const sizes = p.price_options?.sizes ?? [];
  const [text, setText] = useState(plate ? "Dr. A. Sharma" : "ACME TRADERS");
  const [lineCount, setLineCount] = useState(2);
  const [extra, setExtra] = useState<string[]>([plate ? "Cabin 204" : "New Delhi", "", "", ""]);
  const extraLines = extra.slice(0, lineCount - 1);
  const second = extraLines.map((l) => l.trim()).filter(Boolean).join("\n");
  const [size, setSize] = useState(sizes[0]?.label ?? "");
  const [shape, setShape] = useState(o.shapes?.[0]);
  const [color, setColor] = useState((o.inkColors ?? o.textColors)?.[0]);
  const [body, setBody] = useState(o.bodyColors?.[0]);
  const [material, setMaterial] = useState(o.materials?.[0] ?? o.finishes?.[0]);
  const [mounting, setMounting] = useState(o.mounting?.[0]);
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  const nav = useNavigate();
  const unit = priceForSize(p, size);

  const addToCart = () => {
    if (!text.trim()) { toast.error("Add the main text first."); return; }
    add({ key: crypto.randomUUID(), productId: p.id, productName: p.name, unitPrice: unit, quantity: qty,
      customization: { text: text.trim(), secondLine: second.split("\n").join(" / "), lineCount, size, shape, color: [color, body].filter(Boolean).join(" / "), material, mounting } });
    toast.success("Added to cart");
    nav({ to: "/cart" });
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.2fr_1fr]">
      <div className="h-[380px] overflow-hidden rounded-lg border border-border bg-muted lg:sticky lg:top-24 lg:h-[520px]">
        <ClientOnly fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
          <Suspense fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
            <Preview3D kind={plate ? "plate" : "stamp"} text={text} secondLine={second} shape={shape} color={color} material={material} body={body} model={slug} />
          </Suspense>
        </ClientOnly>
      </div>
      <div className="space-y-6">
        <div>
          <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Catalog</Link>
          <p className="mt-3 text-xs uppercase tracking-wider text-primary">{p.product_categories?.name}</p>
          <h1 className="mt-1 font-display text-4xl">{p.name}</h1>
          <p className="mt-2 text-muted-foreground">{p.short_description}</p>
          <p className="mt-2 text-xs text-muted-foreground">Drag the preview to rotate it.</p>
        </div>
        <div className="space-y-2"><Label htmlFor="t1">Line 1 (main text)</Label><Input id="t1" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} /></div>
        <Opt label="Number of Lines" values={["1", "2", "3", "4", "5"]} value={String(lineCount)} onChange={(v) => setLineCount(Number(v))} />
        {extraLines.map((l, i) => (
          <div key={i} className="space-y-2"><Label htmlFor={`t${i + 2}`}>Line {i + 2}</Label><Input id={`t${i + 2}`} maxLength={50} value={l} onChange={(e) => setExtra((x) => x.map((v, j) => (j === i ? e.target.value : v)))} /></div>
        ))}
        <Opt label="Size" values={sizes.map((s) => s.label)} value={size} onChange={setSize} />
        <Opt label="Shape" values={o.shapes} value={shape} onChange={setShape} />
        <Opt label={o.textColors ? "Text colour" : "Ink colour"} values={o.inkColors ?? o.textColors} value={color} onChange={setColor} />
        <Opt label="Body colour" values={o.bodyColors} value={body} onChange={setBody} />
        <Opt label={o.materials ? "Material" : "Finish"} values={o.materials ?? o.finishes} value={material} onChange={setMaterial} />
        <Opt label="Mounting" values={o.mounting} value={mounting} onChange={setMounting} />
        <div className="flex items-center gap-4">
          <Label htmlFor="q">Quantity</Label>
          <Input id="q" type="number" min={1} max={99} className="w-24" value={qty} onChange={(e) => setQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} />
        </div>
        <div className="flex items-center justify-between border-t border-border pt-5">
          <div><p className="text-sm text-muted-foreground">Estimated</p><p className="text-2xl font-semibold">{inr(unit * qty)}</p></div>
          <Button size="lg" onClick={addToCart}>Add to cart</Button>
        </div>
      </div>
    </main>
  );
}

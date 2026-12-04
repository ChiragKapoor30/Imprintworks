import { createFileRoute, Link, notFound, useNavigate, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { activeTextLines, DEFAULT_TEXT_SIZE, MAX_TEXT_LINES, TEXT_SIZES, textSize, type TextLine, type TextFitReport } from "@/lib/stamp-text";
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
          <Button key={v} type="button" variant={value === v ? "default" : "outline"} size="sm" onClick={() => onChange(v)}>{v}</Button>
        ))}
      </div>
    </div>
  );
}

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: all } = useSuspenseQuery(productsQuery);
  const p = all.find((x) => x.slug === slug);
  if (!p) throw notFound();
  const o = p.customization_options ?? {};
  const plate = isPlate(p.product_categories?.slug) || !!o.materials;
  const sizes = p.price_options?.sizes ?? [];
  const [lineCount, setLineCount] = useState(2);
  const [lines, setLines] = useState<TextLine[]>(() => Array.from({ length: MAX_TEXT_LINES }, (_, index) => ({
    text: index === 0 ? (plate ? "Dr. A. Sharma" : "ACME TRADERS") : index === 1 ? (plate ? "Cabin 204" : "New Delhi") : "",
    size: DEFAULT_TEXT_SIZE,
  })));
  const visibleLines = lines.slice(0, lineCount);
  const previewLines = activeTextLines(visibleLines);
  const [fitReports, setFitReports] = useState<Record<number, TextFitReport>>({});
  const reportFit = useCallback((report: TextFitReport) => {
    setFitReports((current) => {
      const previous = current[report.lineNumber];
      if (previous?.text === report.text && previous.size === report.size && previous.reduced === report.reduced) return current;
      return { ...current, [report.lineNumber]: report };
    });
  }, []);
  const updateLine = (index: number, patch: Partial<TextLine>) => setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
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
    add({ key: crypto.randomUUID(), productId: p.id, productName: p.name, unitPrice: unit, quantity: qty,
      customization: { text: previewLines[0]?.text ?? "", secondLine: previewLines.slice(1).map((line) => line.text).join(" / "), lines: previewLines, lineCount: previewLines.length, size, shape, color: [color, body].filter(Boolean).join(" / "), material, mounting } });
    toast.success("Added to cart");
    nav({ to: "/cart" });
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.2fr_1fr]">
      <div className="h-[380px] overflow-hidden rounded-lg border border-border bg-muted lg:sticky lg:top-24 lg:h-[520px]">
        <ClientOnly fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
          <Suspense fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
            <Preview3D kind={plate ? "plate" : "stamp"} lines={previewLines} shape={shape} color={color} material={material} body={body} model={slug} onFit={reportFit} />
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
        <Opt label="Number of Lines" values={["1", "2", "3", "4", "5", "6"]} value={String(lineCount)} onChange={(v) => setLineCount(Number(v))} />
        {visibleLines.map((line, index) => {
          const report = fitReports[index + 1];
          const reduced = !!line.text.trim() && report?.text === line.text.trim() && report.size === textSize(line.size) && report.reduced;
          return (
          <div key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_170px]">
            <div className="min-w-0 space-y-2">
              <Label htmlFor={`t${index + 1}`}>Line {index + 1} (optional)</Label>
              <Input id={`t${index + 1}`} maxLength={50} value={line.text} aria-describedby={reduced ? `fit-hint${index + 1}` : undefined} onChange={(e) => updateLine(index, { text: e.target.value })} />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor={`text-size${index + 1}`}>Font size</Label>
              <Select value={String(textSize(line.size))} onValueChange={(size) => updateLine(index, { size: textSize(size) })}>
                <SelectTrigger id={`text-size${index + 1}`} aria-label={`Font size for line ${index + 1}`} className="h-9 min-w-0"><SelectValue /></SelectTrigger>
                <SelectContent>{TEXT_SIZES.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {reduced && <p id={`fit-hint${index + 1}`} className="col-span-2 text-xs text-muted-foreground">Reduced to fit the stamp</p>}
          </div>
        );})}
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

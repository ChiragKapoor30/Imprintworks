import { createFileRoute, Link, notFound, useNavigate, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { TextLineEditor } from "@/components/store/TextLineEditor";
import { activeTextLines, DEFAULT_TEXT_SIZE, MAX_TEXT_LINES, fitSignature, type TextLine, type TextFitReport } from "@/lib/stamp-text";
import { productsQuery } from "@/lib/queries";
import { inr, isPlate, priceForSize } from "@/lib/catalog";
import { useCart } from "@/lib/cart";

const Preview3D = lazy(() => import("@/components/store/Preview3D"));
const ImpressionPreview = lazy(() => import("@/components/store/Preview3D").then((module) => ({ default: module.ImpressionPreview })));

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
  const [visible, setVisible] = useState([1, 2]);
  const [selected, setSelected] = useState(1);
  const [gap, setGap] = useState(1);
  const [view, setView] = useState<"impression" | "model">("impression");
  const [lines, setLines] = useState<TextLine[]>(() => Array.from({ length: MAX_TEXT_LINES }, (_, index) => ({
    text: index === 0 ? (plate ? "Dr. A. Sharma" : "ACME TRADERS") : index === 1 ? (plate ? "Cabin 204" : "New Delhi") : "",
    size: DEFAULT_TEXT_SIZE,
    lineNumber: index + 1,
  })));
  const visibleLines = lines.filter((_, index) => visible.includes(index + 1));
  const previewLines = activeTextLines(visibleLines);
  const [fitReports, setFitReports] = useState<Record<number, TextFitReport>>({});
  const reportFit = useCallback((report: TextFitReport) => {
    setFitReports((current) => {
      const previous = current[report.lineNumber];
      if (previous?.signature === report.signature && previous.maxSize === report.maxSize && previous.reduced === report.reduced) return current;
      return { ...current, [report.lineNumber]: report };
    });
  }, []);
  const updateLine = (number: number, patch: Partial<TextLine>) => setLines((current) => current.map((line, i) => i + 1 === number ? { ...line, ...patch } : line));
  const addLine = () => {
    const number = Array.from({ length: MAX_TEXT_LINES }, (_, i) => i + 1).find((i) => !visible.includes(i));
    if (number === undefined) return;
    setVisible((current) => [...current, number].sort((a, b) => a - b));
    setSelected(number);
  };
  const removeLine = (number: number) => {
    updateLine(number, { text: "", size: 12, alignment: "center", bold: false, tracking: 0, nudge: 0 });
    const remaining = visible.filter((i) => i !== number);
    setVisible(remaining);
    if (selected === number) setSelected(remaining[0] ?? 1);
  };
  const canAutoFit = previewLines.length > 0 && previewLines.every((line) => fitReports[line.lineNumber]?.signature === fitSignature(line, gap));
  const autoFit = () => {
    if (!canAutoFit) return;
    setLines((current) => current.map((line) => {
      const report = fitReports[line.lineNumber ?? 0];
      return report && visible.includes(report.lineNumber) ? { ...line, size: report.maxSize } : line;
    }));
  };
  const reset = () => {
    setGap(1);
    setLines((current) => current.map((line) => ({ ...line, size: 12, alignment: "center", bold: false, tracking: 0, nudge: 0 })));
  };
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
      customization: { text: previewLines[0]?.text ?? "", secondLine: previewLines.slice(1).map((line) => line.text).join(" / "), lines: previewLines, lineCount: previewLines.length, lineSpacing: gap, size, shape, color: [color, body].filter(Boolean).join(" / "), material, mounting } });
    toast.success("Added to cart");
    nav({ to: "/cart" });
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-6 lg:grid-cols-[1.2fr_1fr] lg:py-10">
      <div className="sticky top-16 z-10 min-w-0 self-start overflow-hidden rounded-md border border-border bg-card lg:top-24">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">{view === "impression" ? "Stamp impression" : "3D model"}</span>
          <div className="flex gap-1" role="group" aria-label="Preview view">
            <Button variant={view === "impression" ? "secondary" : "ghost"} size="sm" onClick={() => setView("impression")}>Impression</Button>
            <Button variant={view === "model" ? "secondary" : "ghost"} size="sm" onClick={() => setView("model")}>3D</Button>
          </div>
        </div>
        <div className="h-[200px] sm:h-[340px] lg:h-[480px]">
        <ClientOnly fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
          <Suspense fallback={<div className="flex h-full items-center justify-center text-muted-foreground">Loading preview…</div>}>
            {view === "impression" ? <ImpressionPreview kind={plate ? "plate" : "stamp"} lines={previewLines} shape={shape} color={color} model={slug} gap={gap} selected={selected} onSelect={setSelected} onFit={reportFit} /> : <Preview3D kind={plate ? "plate" : "stamp"} lines={previewLines} shape={shape} color={color} material={material} body={body} model={slug} gap={gap} onFit={reportFit} />}
          </Suspense>
        </ClientOnly>
        </div>
      </div>
      <div className="min-w-0 space-y-6">
        <div>
          <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Catalog</Link>
          <p className="mt-3 text-xs uppercase tracking-wider text-primary">{p.product_categories?.name}</p>
          <h1 className="mt-1 font-display text-4xl">{p.name}</h1>
          <p className="mt-2 text-muted-foreground">{p.short_description}</p>
        </div>
        <TextLineEditor lines={lines} visible={visible} selected={selected} gap={gap} reports={fitReports} onSelect={setSelected} onChange={updateLine} onAdd={addLine} onRemove={removeLine} onGap={setGap} onAutoFit={autoFit} onReset={reset} canAutoFit={canAutoFit} />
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

import type * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { categoriesQuery, productsQuery, settingsQuery } from "@/lib/queries";
import { inr } from "@/lib/catalog";
import hero from "@/assets/workshop-hero.jpg";
import stampsImg from "@/assets/stamps-editorial.jpg";
import platesImg from "@/assets/nameplates-editorial.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Imprint Works — Custom Stamps, Seals & Nameplates" },
      { name: "description", content: "Design custom rubber stamps, company seals and acrylic or steel nameplates with a live 3D preview. Order on WhatsApp." },
      { property: "og:title", content: "Imprint Works — Custom Stamps, Seals & Nameplates" },
      { property: "og:description", content: "Design your stamp or nameplate in 3D and order on WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(categoriesQuery),
    context.queryClient.ensureQueryData(productsQuery),
    context.queryClient.ensureQueryData(settingsQuery),
  ]),
  component: Home,
});

function Home() {
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: products } = useSuspenseQuery(productsQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const list = useMemo(() => products.filter((p) =>
    (!cat || p.category_id === cat) &&
    (!q || (p.name + p.short_description + (p.product_categories?.name ?? "")).toLowerCase().includes(q.toLowerCase()))), [products, q, cat]);

  return (
    <main>
      <section className="relative overflow-hidden">
        <img src={hero} alt="Stamp-maker's workbench" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 md:py-28">
          <p className="text-sm uppercase tracking-[0.2em] text-primary">{settings.hero_note || "Made to order"}</p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl leading-tight md:text-6xl">Stamps, seals & nameplates — shaped by you, in 3D.</h1>
          <p className="mt-5 max-w-xl text-muted-foreground">Type your text, pick a finish, turn it around in the preview, then send your order on WhatsApp. No payment online — we confirm the final quote with you.</p>
          <a href="#catalog" className="mt-8 inline-flex rounded-md bg-primary px-6 py-3 font-medium text-primary-foreground hover:bg-primary/90">Start designing</a>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-10 md:grid-cols-2">
        {[{ img: stampsImg, t: "Stamps & Seals", d: "Self-inking, pre-inked, company and embossing seals." }, { img: platesImg, t: "Nameplates", d: "Acrylic and stainless steel for doors, desks and offices." }].map((b) => (
          <div key={b.t} className="flex overflow-hidden rounded-lg border border-border bg-card">
            <img src={b.img} alt={b.t} className="h-40 w-40 object-cover" loading="lazy" />
            <div className="p-5"><h2 className="font-display text-2xl">{b.t}</h2><p className="mt-2 text-sm text-muted-foreground">{b.d}</p></div>
          </div>
        ))}
      </section>

      <section id="catalog" className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-3xl">Catalog</h2>
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="pl-9" />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Chip active={!cat} onClick={() => setCat(null)}>All</Chip>
          {cats.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link key={p.id} to="/product/$slug" params={{ slug: p.slug }} className="group rounded-lg border border-border bg-card p-5 transition hover:border-primary">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{p.product_categories?.name}</p>
              <h3 className="mt-2 font-display text-xl group-hover:text-primary">{p.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.short_description}</p>
              <p className="mt-4 font-semibold">From {inr(Number(p.base_price))}</p>
            </Link>
          ))}
          {list.length === 0 && <p className="text-muted-foreground">No products match your search.</p>}
        </div>
        <p className="mt-8 text-xs text-muted-foreground">Prices are estimates; the final quote is confirmed on WhatsApp.</p>
      </section>
    </main>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`rounded-full border px-4 py-1.5 text-sm ${active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}>{children}</button>;
}

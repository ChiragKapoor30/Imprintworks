import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables, TablesInsert } from "@/integrations/supabase/types";
import { inr } from "@/lib/catalog";

type Category = Tables<"product_categories">;
type Product = Tables<"products">;
type Enquiry = Tables<"customer_enquiries">;
type SettingsRow = Tables<"store_settings">;
type Section = "enquiries" | "catalog" | "settings";
type OptionKey = "shapes" | "inkColors" | "bodyColors" | "textColors" | "materials" | "finishes" | "mounting";

const optionFields: { key: OptionKey; label: string }[] = [
  { key: "shapes", label: "Shapes" },
  { key: "inkColors", label: "Ink colours" },
  { key: "bodyColors", label: "Body colours" },
  { key: "textColors", label: "Text colours" },
  { key: "materials", label: "Materials" },
  { key: "finishes", label: "Finishes" },
  { key: "mounting", label: "Mounting options" },
];

const statuses = [
  ["whatsapp_order_initiated", "WhatsApp started"],
  ["enquiry_received", "Enquiry received"],
  ["quotation_sent", "Quotation sent"],
  ["customer_approved", "Customer approved"],
  ["in_production", "In production"],
  ["dispatched", "Dispatched"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
] as const;

type CategoryDraft = { name: string; slug: string; description: string; active: boolean; sortOrder: string };
type ProductDraft = {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  basePrice: string;
  sizes: string;
  active: boolean;
  sortOrder: string;
};
type SettingsDraft = {
  businessName: string;
  heroNote: string;
  whatsappNumber: string;
  supportNumber: string;
  whatsappVisible: boolean;
  orderMessage: string;
};

const emptyCategory: CategoryDraft = { name: "", slug: "", description: "", active: true, sortOrder: "0" };
const emptyProduct: ProductDraft = { name: "", slug: "", description: "", categoryId: "", basePrice: "0", sizes: "", active: true, sortOrder: "0" };
const emptyOptionsDraft: Record<OptionKey, string> = {
  shapes: "", inkColors: "", bodyColors: "", textColors: "", materials: "", finishes: "", mounting: "",
};
const emptySettings: SettingsDraft = {
  businessName: "Imprint Works",
  heroNote: "",
  whatsappNumber: "",
  supportNumber: "",
  whatsappVisible: true,
  orderMessage: "",
};

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function optionLists(value: Json): Record<OptionKey, string[]> {
  const source: Record<string, Json | undefined> = value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
  return Object.fromEntries(optionFields.map(({ key }) => {
    const list = source[key];
    return [key, Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : []];
  })) as Record<OptionKey, string[]>;
}

function sizeLines(value: Json) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const sizes = value["sizes"];
  if (!Array.isArray(sizes)) return "";
  return sizes.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const label = item["label"];
    const price = item["price"];
    return typeof label === "string" && typeof price === "number" ? [`${label} | ${price}`] : [];
  }).join("\n");
}

function readSetting(rows: SettingsRow[], key: string, fallback = "") {
  const value = rows.find((row) => row.setting_key === key)?.setting_value;
  return typeof value === "string" ? value : fallback;
}

function formatItems(value: Json) {
  if (!Array.isArray(value)) return "Order items unavailable";
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return "Item details unavailable";
    const name = typeof entry["product_name"] === "string" ? entry["product_name"] : "Product";
    const quantity = typeof entry["quantity"] === "number" ? entry["quantity"] : 1;
    const subtotal = typeof entry["subtotal"] === "number" ? inr(entry["subtotal"]) : "";
    const rawCustom = entry["customization"];
    const custom: Record<string, Json | undefined> = rawCustom && typeof rawCustom === "object" && !Array.isArray(rawCustom)
      ? rawCustom
      : {};
    const line = [custom["text"], custom["secondLine"]].filter((part): part is string => typeof part === "string" && part.length > 0).join(" / ");
    return `${name} × ${quantity}${subtotal ? ` · ${subtotal}` : ""}${line ? `\n   ${line}` : ""}`;
  }).join("\n\n");
}

function SectionButton({ active, children, onClick }: { active: boolean; children: string; onClick: () => void }) {
  return <Button type="button" variant={active ? "default" : "outline"} onClick={onClick}>{children}</Button>;
}

export function OwnerDashboard({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>("enquiries");
  const [newEmail, setNewEmail] = useState("");
  const [settingsDraft, setSettingsDraft] = useState<SettingsDraft>(emptySettings);

  const categoriesQuery = useQuery({
    queryKey: ["owner", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("product_categories").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const productsQuery = useQuery({
    queryKey: ["owner", "products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const enquiriesQuery = useQuery({
    queryKey: ["owner", "enquiries"],
    queryFn: async () => {
      const { data, error } = await supabase.from("customer_enquiries").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const settingsQuery = useQuery({
    queryKey: ["owner", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_settings").select("*").order("setting_key");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const rows = settingsQuery.data;
    if (!rows) return;
    const visible = rows.find((row) => row.setting_key === "whatsapp_visible")?.setting_value;
    setSettingsDraft({
      businessName: readSetting(rows, "business_name", "Imprint Works"),
      heroNote: readSetting(rows, "hero_note"),
      whatsappNumber: readSetting(rows, "whatsapp_business_number"),
      supportNumber: readSetting(rows, "support_number"),
      whatsappVisible: typeof visible === "boolean" ? visible : true,
      orderMessage: readSetting(rows, "default_order_message"),
    });
  }, [settingsQuery.data]);

  const refreshOwnerData = async () => {
    await queryClient.invalidateQueries({ queryKey: ["owner"] });
    await queryClient.invalidateQueries({ queryKey: ["settings"] });
    await queryClient.invalidateQueries({ queryKey: ["categories"] });
    await queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const requestEmailChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = newEmail.trim();
    if (!email || email.toLowerCase() === user.email?.toLowerCase()) {
      toast.error("Enter a different email address.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ email });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewEmail("");
    toast.success("Check your inbox to confirm the email change.");
  };

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const updatedAt = new Date().toISOString();
    const rows: TablesInsert<"store_settings">[] = [
      { setting_key: "business_name", setting_value: settingsDraft.businessName.trim() as Json, updated_at: updatedAt },
      { setting_key: "hero_note", setting_value: settingsDraft.heroNote.trim() as Json, updated_at: updatedAt },
      { setting_key: "whatsapp_business_number", setting_value: settingsDraft.whatsappNumber.trim() as Json, updated_at: updatedAt },
      { setting_key: "support_number", setting_value: settingsDraft.supportNumber.trim() as Json, updated_at: updatedAt },
      { setting_key: "whatsapp_visible", setting_value: settingsDraft.whatsappVisible, updated_at: updatedAt },
      { setting_key: "default_order_message", setting_value: settingsDraft.orderMessage.trim() as Json, updated_at: updatedAt },
    ];
    const { error } = await supabase.from("store_settings").upsert(rows, { onConflict: "setting_key" });
    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshOwnerData();
    toast.success("Store settings saved.");
  };

  const updateStatus = async (enquiry: Enquiry, status: string) => {
    const { error } = await supabase.from("customer_enquiries").update({ status, updated_at: new Date().toISOString() }).eq("id", enquiry.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["owner", "enquiries"] });
    toast.success(`Order ${enquiry.reference} updated.`);
  };

  const loading = categoriesQuery.isLoading || productsQuery.isLoading || enquiriesQuery.isLoading || settingsQuery.isLoading;
  const queryError = categoriesQuery.error ?? productsQuery.error ?? enquiriesQuery.error ?? settingsQuery.error;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Imprint Works</p>
          <h1 className="mt-1 font-display text-4xl">Owner desk</h1>
        </div>
        <p className="break-all text-sm text-muted-foreground">Signed in as {user.email}</p>
      </div>

      <section className="border-b border-border py-5" aria-label="Owner sections">
        <div className="flex flex-wrap gap-2">
          <SectionButton active={section === "enquiries"} onClick={() => setSection("enquiries")}>Orders & enquiries</SectionButton>
          <SectionButton active={section === "catalog"} onClick={() => setSection("catalog")}>Catalog</SectionButton>
          <SectionButton active={section === "settings"} onClick={() => setSection("settings")}>Store settings</SectionButton>
        </div>
      </section>

      <section className="py-6">
        {loading && <p className="text-muted-foreground">Loading your store…</p>}
        {queryError && <p role="alert" className="text-destructive">{queryError.message}</p>}
        {!loading && !queryError && section === "enquiries" && (
          <EnquiriesPanel enquiries={enquiriesQuery.data ?? []} onStatusChange={updateStatus} />
        )}
        {!loading && !queryError && section === "catalog" && (
          <CatalogPanel categories={categoriesQuery.data ?? []} products={productsQuery.data ?? []} onSaved={refreshOwnerData} />
        )}
        {!loading && !queryError && section === "settings" && (
          <SettingsPanel
            draft={settingsDraft}
            setDraft={setSettingsDraft}
            onSave={saveSettings}
            currentEmail={user.email ?? ""}
            newEmail={newEmail}
            setNewEmail={setNewEmail}
            onEmailChange={requestEmailChange}
          />
        )}
      </section>
    </main>
  );
}

function EnquiriesPanel({ enquiries, onStatusChange }: { enquiries: Enquiry[]; onStatusChange: (enquiry: Enquiry, status: string) => void }) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-display text-2xl">Orders & enquiries</h2><p className="mt-1 text-sm text-muted-foreground">{enquiries.length} saved enquiries</p></div>
      </div>
      {enquiries.length === 0 ? <p className="border-y border-border py-8 text-muted-foreground">New customer enquiries will appear here.</p> : (
        <ul className="divide-y divide-border border-y border-border">
          {enquiries.map((enquiry) => (
            <li key={enquiry.id} className="grid gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="font-semibold">{enquiry.reference}</h3>
                  <span className="text-sm text-muted-foreground">{new Date(enquiry.created_at).toLocaleString("en-IN")}</span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div><p className="font-medium">{enquiry.customer_name}</p><p className="text-sm text-muted-foreground">{enquiry.customer_phone}{enquiry.customer_email ? ` · ${enquiry.customer_email}` : ""}</p></div>
                  <p className="text-sm text-muted-foreground">{enquiry.delivery_address}, {enquiry.city}, {enquiry.state} {enquiry.postal_code}</p>
                </div>
                <pre className="mt-4 whitespace-pre-wrap font-sans text-sm">{formatItems(enquiry.items)}</pre>
                {enquiry.special_instructions && <p className="mt-3 text-sm text-muted-foreground">Note: {enquiry.special_instructions}</p>}
                <p className="mt-4 font-semibold">Estimate {inr(Number(enquiry.estimated_total))} · {enquiry.total_quantity} items</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`status-${enquiry.id}`}>Order status</Label>
                <Select value={enquiry.status} onValueChange={(value) => onStatusChange(enquiry, value)}>
                  <SelectTrigger id={`status-${enquiry.id}`} aria-label={`Status for ${enquiry.reference}`}><SelectValue /></SelectTrigger>
                  <SelectContent>{statuses.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CatalogPanel({ categories, products, onSaved }: { categories: Category[]; products: Product[]; onSaved: () => Promise<void> }) {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft>(emptyCategory);
  const [productId, setProductId] = useState<string | null>(null);
  const [productDraft, setProductDraft] = useState<ProductDraft>(emptyProduct);
  const [optionsDraft, setOptionsDraft] = useState<Record<OptionKey, string>>({ ...emptyOptionsDraft });

  const beginCategory = (category?: Category) => {
    setCategoryId(category?.id ?? null);
    setCategoryDraft(category ? {
      name: category.name,
      slug: category.slug,
      description: category.description,
      active: category.active,
      sortOrder: String(category.sort_order),
    } : { ...emptyCategory });
  };

  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = {
      name: categoryDraft.name.trim(),
      slug: slugify(categoryDraft.slug || categoryDraft.name),
      description: categoryDraft.description.trim(),
      active: categoryDraft.active,
      sort_order: Number(categoryDraft.sortOrder) || 0,
      updated_at: new Date().toISOString(),
    };
    if (!payload.name || !payload.slug) { toast.error("Enter a category name."); return; }
    const result = categoryId
      ? await supabase.from("product_categories").update(payload).eq("id", categoryId)
      : await supabase.from("product_categories").insert(payload);
    if (result.error) { toast.error(result.error.message); return; }
    await onSaved();
    beginCategory();
    toast.success("Category saved.");
  };

  const beginProduct = (product?: Product) => {
    setProductId(product?.id ?? null);
    setProductDraft(product ? {
      name: product.name,
      slug: product.slug,
      description: product.short_description,
      categoryId: product.category_id,
      basePrice: String(product.base_price),
      sizes: sizeLines(product.price_options),
      active: product.active,
      sortOrder: String(product.sort_order),
    } : { ...emptyProduct, categoryId: categories[0]?.id ?? "" });
    setOptionsDraft(product ? Object.fromEntries(optionFields.map(({ key }) => [key, optionLists(product.customization_options)[key].join(", ")])) as Record<OptionKey, string> : { ...emptyOptionsDraft });
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const basePrice = Number(productDraft.basePrice);
    if (!productDraft.name.trim() || !productDraft.categoryId || !Number.isFinite(basePrice) || basePrice < 0) {
      toast.error("Enter a product name, category, and valid price.");
      return;
    }
    const sizes = productDraft.sizes.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const separator = line.lastIndexOf("|");
      const label = separator < 0 ? "" : line.slice(0, separator).trim();
      const price = separator < 0 ? Number.NaN : Number(line.slice(separator + 1).trim());
      return { label, price };
    });
    if (sizes.some((size) => !size.label || !Number.isFinite(size.price) || size.price < 0)) {
      toast.error("Enter each size as a label, a vertical bar, and its price.");
      return;
    }
    const slug = slugify(productDraft.slug || productDraft.name);
    const customizationOptions = Object.fromEntries(optionFields.flatMap(({ key }) => {
      const values = optionsDraft[key].split(",").map((value) => value.trim()).filter(Boolean);
      return values.length ? [[key, values]] : [];
    })) as Json;
    const payload = {
      name: productDraft.name.trim(),
      slug,
      short_description: productDraft.description.trim(),
      category_id: productDraft.categoryId,
      base_price: basePrice,
      price_options: { sizes } as Json,
      customization_options: customizationOptions,
      active: productDraft.active,
      sort_order: Number(productDraft.sortOrder) || 0,
      updated_at: new Date().toISOString(),
    };
    const result = productId
      ? await supabase.from("products").update(payload).eq("id", productId)
      : await supabase.from("products").insert(payload);
    if (result.error) { toast.error(result.error.message); return; }
    await onSaved();
    beginProduct();
    toast.success("Product saved.");
  };

  return (
    <div className="space-y-12">
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-display text-2xl">Categories</h2><p className="mt-1 text-sm text-muted-foreground">Turn categories on or off without deleting them.</p></div>
          <Button type="button" variant="outline" onClick={() => beginCategory()}>New category</Button>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <ul className="divide-y divide-border border-y border-border">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-3 py-3">
                <div><p className="font-medium">{category.name}</p><p className="text-sm text-muted-foreground">{category.active ? "Visible" : "Hidden"} · {category.slug}</p></div>
                <Button type="button" size="sm" variant="outline" onClick={() => beginCategory(category)}>Edit</Button>
              </li>
            ))}
          </ul>
          <form onSubmit={saveCategory} className="space-y-4 border-t border-border pt-4 lg:border-t-0 lg:pt-0">
            <h3 className="font-semibold">{categoryId ? "Edit category" : "New category"}</h3>
            <div className="space-y-2"><Label htmlFor="category-name">Name</Label><Input id="category-name" required value={categoryDraft.name} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="category-slug">Web address name</Label><Input id="category-slug" value={categoryDraft.slug} onChange={(event) => setCategoryDraft({ ...categoryDraft, slug: event.target.value })} placeholder="Made from the name if blank" /></div>
            <div className="space-y-2"><Label htmlFor="category-description">Description</Label><Textarea id="category-description" value={categoryDraft.description} onChange={(event) => setCategoryDraft({ ...categoryDraft, description: event.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="category-order">Display order</Label><Input id="category-order" type="number" value={categoryDraft.sortOrder} onChange={(event) => setCategoryDraft({ ...categoryDraft, sortOrder: event.target.value })} /></div>
              <label className="flex items-center gap-2 pt-7 text-sm"><Checkbox checked={categoryDraft.active} onCheckedChange={(active) => setCategoryDraft({ ...categoryDraft, active: active === true })} />Visible in shop</label>
            </div>
            <Button type="submit">Save category</Button>
          </form>
        </div>
      </section>

      <section className="border-t border-border pt-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-display text-2xl">Products</h2><p className="mt-1 text-sm text-muted-foreground">Manage names, estimated prices, options, and shop visibility.</p></div>
          <Button type="button" variant="outline" onClick={() => beginProduct()}>New product</Button>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
          <ul className="divide-y divide-border border-y border-border">
            {products.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0"><p className="truncate font-medium">{product.name}</p><p className="text-sm text-muted-foreground">{product.active ? "Visible" : "Hidden"} · From {inr(Number(product.base_price))}</p></div>
                <Button type="button" size="sm" variant="outline" onClick={() => beginProduct(product)}>Edit</Button>
              </li>
            ))}
          </ul>
          <form onSubmit={saveProduct} className="space-y-4 border-t border-border pt-4 lg:border-t-0 lg:pt-0">
            <h3 className="font-semibold">{productId ? "Edit product" : "New product"}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="product-name">Name</Label><Input id="product-name" required value={productDraft.name} onChange={(event) => setProductDraft({ ...productDraft, name: event.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="product-slug">Web address name</Label><Input id="product-slug" value={productDraft.slug} onChange={(event) => setProductDraft({ ...productDraft, slug: event.target.value })} placeholder="Made from the name if blank" /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="product-description">Description</Label><Textarea id="product-description" value={productDraft.description} onChange={(event) => setProductDraft({ ...productDraft, description: event.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label>Category</Label><Select value={productDraft.categoryId} onValueChange={(categoryId) => setProductDraft({ ...productDraft, categoryId })}><SelectTrigger aria-label="Product category"><SelectValue placeholder="Choose a category" /></SelectTrigger><SelectContent>{categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label htmlFor="product-base-price">Starting estimate (₹)</Label><Input id="product-base-price" type="number" min="0" step="0.01" required value={productDraft.basePrice} onChange={(event) => setProductDraft({ ...productDraft, basePrice: event.target.value })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="product-sizes">Size prices</Label><Textarea id="product-sizes" value={productDraft.sizes} onChange={(event) => setProductDraft({ ...productDraft, sizes: event.target.value })} placeholder="Small | 249&#10;Medium | 349" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {optionFields.map(({ key, label }) => (
                <div className="space-y-2" key={key}><Label htmlFor={`option-${key}`}>{label}</Label><Input id={`option-${key}`} value={optionsDraft[key]} onChange={(event) => setOptionsDraft({ ...optionsDraft, [key]: event.target.value })} placeholder="Separate choices with commas" /></div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="product-order">Display order</Label><Input id="product-order" type="number" value={productDraft.sortOrder} onChange={(event) => setProductDraft({ ...productDraft, sortOrder: event.target.value })} /></div>
              <label className="flex items-center gap-2 pt-7 text-sm"><Checkbox checked={productDraft.active} onCheckedChange={(active) => setProductDraft({ ...productDraft, active: active === true })} />Visible in shop</label>
            </div>
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={categories.length === 0}>Save product</Button><Button type="button" variant="outline" onClick={() => beginProduct()}>Clear form</Button></div>
            {categories.length === 0 && <p className="text-sm text-destructive">Create a category before adding a product.</p>}
          </form>
        </div>
      </section>
    </div>
  );
}

function SettingsPanel({
  draft,
  setDraft,
  onSave,
  currentEmail,
  newEmail,
  setNewEmail,
  onEmailChange,
}: {
  draft: SettingsDraft;
  setDraft: (draft: SettingsDraft) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  currentEmail: string;
  newEmail: string;
  setNewEmail: (email: string) => void;
  onEmailChange: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="space-y-12">
      <section>
        <h2 className="font-display text-2xl">Store settings</h2>
        <form onSubmit={onSave} className="mt-5 max-w-3xl space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="business-name">Store name</Label><Input id="business-name" required value={draft.businessName} onChange={(event) => setDraft({ ...draft, businessName: event.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="hero-note">Short store message</Label><Input id="hero-note" value={draft.heroNote} onChange={(event) => setDraft({ ...draft, heroNote: event.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="whatsapp-number">WhatsApp Business number</Label><Input id="whatsapp-number" type="tel" value={draft.whatsappNumber} onChange={(event) => setDraft({ ...draft, whatsappNumber: event.target.value })} placeholder="Leave blank until ready" /></div>
            <div className="space-y-2"><Label htmlFor="support-number">Support phone number</Label><Input id="support-number" type="tel" value={draft.supportNumber} onChange={(event) => setDraft({ ...draft, supportNumber: event.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.whatsappVisible} onCheckedChange={(visible) => setDraft({ ...draft, whatsappVisible: visible === true })} />Offer WhatsApp ordering when a number is set</label>
          <div className="space-y-2"><Label htmlFor="order-message">Order message ending</Label><Textarea id="order-message" value={draft.orderMessage} onChange={(event) => setDraft({ ...draft, orderMessage: event.target.value })} /></div>
          <Button type="submit">Save store settings</Button>
        </form>
      </section>

      <section className="max-w-3xl border-t border-border pt-8">
        <h2 className="font-display text-2xl">Sign-in email</h2>
        <p className="mt-2 text-sm text-muted-foreground">Current email: {currentEmail}. Confirm the new address from its inbox before it becomes active.</p>
        <form onSubmit={onEmailChange} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full space-y-2 sm:max-w-sm"><Label htmlFor="new-owner-email">New email address</Label><Input id="new-owner-email" type="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} /></div>
          <Button type="submit" variant="outline">Send confirmation</Button>
        </form>
      </section>
    </div>
  );
}
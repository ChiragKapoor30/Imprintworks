import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Product } from "./catalog";

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const { data, error } = await supabase.from("product_categories").select("id,slug,name,description").order("sort_order");
    if (error) throw error;
    return data;
  },
});
export const productsQuery = queryOptions({
  queryKey: ["products"],
  queryFn: async () => {
    const { data, error } = await supabase.from("products").select("*, product_categories(name,slug)").eq("active", true).order("sort_order");
    if (error) throw error;
    return data as unknown as Product[];
  },
});
export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("store_settings").select("setting_key,setting_value");
    if (error) throw error;
    const s: Record<string, unknown> = {};
    data.forEach((r) => (s[r.setting_key] = r.setting_value));
    return s as { business_name?: string; whatsapp_business_number?: string; whatsapp_visible?: boolean; default_order_message?: string; hero_note?: string; support_number?: string };
  },
});

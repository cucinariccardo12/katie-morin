import "server-only";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, key, { auth: { persistSession: false } });

export type Work = {
  id: string;
  slug: string;
  title: string;
  series: string | null;
  year: number | null;
  medium: string | null;
  dimensions: string | null;
  description: string | null;
  image_path: string;
  room_path: string | null;
  kind: "painting" | "light";
  art_path: string | null;
  art_width: number | null;
  art_height: number | null;
  price: number | null;
  width: number | null;
  height: number | null;
  status: "available" | "sold" | "not_for_sale" | "private";
  featured: boolean;
  position: number;
};

export { imageUrl } from "./img";

export async function getWorks(): Promise<Work[]> {
  const { data, error } = await supabase.from("works").select("*").order("position");
  if (error) throw error;
  return (data ?? []) as Work[];
}

export async function getWork(slug: string): Promise<Work | null> {
  const { data } = await supabase.from("works").select("*").eq("slug", slug).maybeSingle();
  return (data as Work | null) ?? null;
}

export async function getSettings(): Promise<Record<string, string>> {
  const { data } = await supabase.from("settings").select("key, value");
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}

export const priceLabel = (p: number | null) => (p ? `$${p.toLocaleString("en-US")}` : "");

export const statusLabel: Record<Work["status"], string> = {
  available: "Available",
  sold: "Sold",
  not_for_sale: "Not for sale",
  private: "Private collection",
};

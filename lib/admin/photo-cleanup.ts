import "server-only";
import { revalidateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { originalPathFor } from "@/lib/media";
import { CATALOG_TAG } from "@/lib/data";

/** Days after a piece is sold before its extra photos are removed. */
export const SOLD_PHOTO_DAYS = 7;

interface ImageRow {
  id: string;
  product_id: string;
  url: string;
  position: number;
}

/**
 * Sold more than a week ago: keep only the cover photo (the first one) and delete the rest,
 * both the rows and the stored files (watermarked copy + clean copy). Runs from the daily cron.
 * Works through a limited number of pieces per run; the next run continues.
 */
export async function trimSoldPhotos(maxProducts = 40): Promise<{ products: number; photos: number }> {
  if (!isSupabaseConfigured()) return { products: 0, photos: 0 };
  const db = createAdminClient();
  const cutoff = new Date(Date.now() - SOLD_PHOTO_DAYS * 86_400_000).toISOString();

  // Pieces sold before the cutoff that still have an extra photo (position > 0 means "not the first").
  const { data: extra, error } = await db
    .from("product_images")
    .select("product_id, products!inner(status, sold_at)")
    .eq("products.status", "sold")
    .not("products.sold_at", "is", null)
    .lt("products.sold_at", cutoff)
    .gt("position", 0)
    .limit(1000);
  if (error) throw error;
  const ids = Array.from(new Set((extra ?? []).map((r) => r.product_id as string))).slice(0, maxProducts);
  if (!ids.length) return { products: 0, photos: 0 };

  const { data: rows, error: re } = await db.from("product_images").select("id, product_id, url, position").in("product_id", ids).order("position");
  if (re) throw re;

  let products = 0;
  let photos = 0;
  for (const id of ids) {
    const mine = ((rows ?? []) as ImageRow[]).filter((r) => r.product_id === id);
    const [cover, ...rest] = mine;
    if (!cover || !rest.length) continue;

    // Check again right before deleting: the piece may have been put back on sale meanwhile.
    const { data: still } = await db.from("products").select("id").eq("id", id).eq("status", "sold").lt("sold_at", cutoff).maybeSingle();
    if (!still) continue;

    const { error: de } = await db.from("product_images").delete().in("id", rest.map((r) => r.id));
    if (de) throw de;

    // Remove the files, except any still used by a remaining photo row (the cover, another listing, or an order's thumbnail).
    const urls = Array.from(new Set(rest.map((r) => r.url))).filter((u) => u !== cover.url);
    const { data: used } = urls.length ? await db.from("product_images").select("url").in("url", urls) : { data: [] };
    const { data: ordered } = urls.length ? await db.from("order_items").select("image_url").in("image_url", urls) : { data: [] };
    const keep = new Set([...(used ?? []).map((r) => r.url as string), ...(ordered ?? []).map((r) => r.image_url as string)]);
    const paths = urls.filter((u) => !keep.has(u)).map(originalPathFor).filter((p): p is string => !!p);
    if (paths.length) {
      await db.storage.from("product-media").remove(paths);
      await db.storage.from("product-originals").remove(paths);
    }
    products += 1;
    photos += rest.length;
  }
  if (products) revalidateTag(CATALOG_TAG);
  return { products, photos };
}

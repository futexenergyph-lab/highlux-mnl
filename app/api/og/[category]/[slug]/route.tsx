import { getBaseProduct, getProduct, getProductBrandless } from "@/lib/data";
import { renderProductCard } from "@/lib/og-product";
import type { CategorySlug } from "@/lib/types";

// No request may run longer than this (a stuck request would otherwise be billed for minutes).
export const maxDuration = 60;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Product card PNG (1200×630): the link preview for product pages (and the catalog feed when a piece has no JPG/PNG photo).
 * Pages link it with ?v=<code of price/status…>, so a new price gets a new address and chat apps fetch it again.
 * ?regular=1: the regular listing (regular price, no flash sale tag). A brand-free link draws the card without the brand.
 */
export async function GET(req: Request, { params }: { params: { category: string; slug: string } }) {
  const q = new URL(req.url).searchParams;
  const regular = q.get("regular") === "1";
  const cat = params.category as CategorySlug;
  const found = (await (regular ? getBaseProduct : getProduct)(cat, params.slug)) ?? (regular ? null : await getProductBrandless(cat, params.slug));
  if (!found) return new Response("Not found", { status: 404 });
  const res = await renderProductCard(params.category, params.slug, undefined, regular);
  // ?v= changes whenever the price/status changes, so a versioned picture never goes stale: keep it a year
  // (drawn once, then served from Vercel's cache). Unversioned (catalog feed): a day.
  res.headers.set("cache-control", q.get("v") ? "public, max-age=31536000, s-maxage=31536000, immutable" : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  return res;
}

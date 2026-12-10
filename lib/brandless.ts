/** Brand-free text and links for Facebook posts (Facebook flags brand names on resale posts). */

const ALIASES: Record<string, string[]> = {
  "louis-vuitton": ["LV"],
  "saint-laurent": ["Yves Saint Laurent", "YSL"],
  "yves-saint-laurent": ["Saint Laurent", "YSL"],
  "christian-dior": ["Dior"],
  dior: ["Christian Dior"],
  hermes: ["Hermès", "Hermes"],
  "salvatore-ferragamo": ["Ferragamo"],
  ferragamo: ["Salvatore Ferragamo"],
  "bottega-veneta": ["BV"],
  "christian-louboutin": ["Louboutin"],
  "van-cleef-arpels": ["Van Cleef & Arpels", "Van Cleef and Arpels", "VCA"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Removes the brand name (and its common short forms) from a text, tidying leftover spaces. */
export function stripBrand(text: string, brand: string, brandSlug: string): string {
  const names = [brand, ...(ALIASES[brandSlug] ?? [])].filter(Boolean).sort((a, b) => b.length - a.length);
  let out = text;
  for (const n of names) out = out.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escape(n)}(?:'s|’s)?(?![\\p{L}\\p{N}])`, "giu"), "$1");
  return out
    .split("\n")
    .map((l) => l.replace(/[ \t]{2,}/g, " ").replace(/^[ \t]*[-–·|:,][ \t]*/, "").trim())
    .join("\n");
}

/** "rimowa-aluminum-cabin-size-luggage" → "aluminum-cabin-size-luggage". */
export function brandlessSlug(p: { slug: string; brand: string; brandSlug: string }): string {
  const prefixes = [p.brandSlug, ...(ALIASES[p.brandSlug] ?? []).map((a) => a.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))].filter(Boolean);
  for (const pre of prefixes) if (p.slug.startsWith(`${pre}-`) && p.slug.length > pre.length + 1) return p.slug.slice(pre.length + 1);
  return p.slug;
}

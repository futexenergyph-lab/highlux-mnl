import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";
import { formatPHP } from "@/lib/utils";

export interface HistoryEntry {
  at: string;
  kind: "listed" | "edit" | "status" | "bidding" | "flash" | "sale";
  text: string;
}

const g = globalThis as unknown as { __highluxProductEvents?: { productId: string; summary: string; at: string }[] };
const memory = () => (g.__highluxProductEvents ??= []);

/** Saves one line in a piece's history. Never breaks the action that called it. */
export async function logProductEvent(productId: string, summary: string) {
  if (!summary) return;
  if (!isSupabaseConfigured()) {
    memory().push({ productId, summary, at: new Date().toISOString() });
    return;
  }
  await createAdminClient()
    .from("product_events")
    .insert({ product_id: productId, summary })
    .then(
      () => undefined,
      () => undefined,
    );
}

const STATUS: Record<string, string> = { available: "Available", reserved: "Reserved", sold: "Sold", hidden: "Hidden from site" };

/** Plain-language list of what changed between two versions of a listing (empty if nothing worth noting). */
export function describeEdit(before: Product, after: Pick<Product, "title" | "price" | "compareAtPrice" | "status" | "description" | "condition" | "images" | "featured">) {
  const out: string[] = [];
  if (before.price !== after.price) out.push(`Price ${formatPHP(before.price)} → ${formatPHP(after.price)}`);
  if ((before.compareAtPrice ?? null) !== (after.compareAtPrice ?? null))
    out.push(`Was price ${before.compareAtPrice ? formatPHP(before.compareAtPrice) : "none"} → ${after.compareAtPrice ? formatPHP(after.compareAtPrice) : "none"}`);
  if (before.title !== after.title) out.push(`Name changed to “${after.title}”`);
  const was = new Set(before.images.map((i) => i.url));
  const now = new Set(after.images.map((i) => i.url));
  const added = after.images.filter((i) => !was.has(i.url)).length;
  const removed = before.images.filter((i) => !now.has(i.url)).length;
  if (added) out.push(`${added} photo${added === 1 ? "" : "s"} added`);
  if (removed) out.push(`${removed} photo${removed === 1 ? "" : "s"} removed`);
  if (!added && !removed && before.images.map((i) => i.url).join() !== after.images.map((i) => i.url).join()) out.push("Photos reordered");
  if ((before.description ?? "") !== (after.description ?? "")) out.push("Description edited");
  if (before.condition !== after.condition) out.push(`Condition changed`);
  if (before.status !== after.status) out.push(`Status ${STATUS[before.status]} → ${STATUS[after.status]}`);
  if (before.featured !== after.featured) out.push(after.featured ? "Added to Curated Picks" : "Removed from Curated Picks");
  return out.join(" · ");
}

export const statusText = (from: string, to: string) => `Status ${STATUS[from] ?? from} → ${STATUS[to] ?? to}`;

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

/** Everything known about a piece, newest first: logged edits plus bidding, flash sales and sales from their own records. */
export async function productHistory(product: Product): Promise<HistoryEntry[]> {
  // createdAt is the listing date, which moves forward when an edit puts the piece back on top.
  const out: HistoryEntry[] = [{ at: product.createdAt, kind: "listed", text: "Listed / moved to the top of the shop" }];

  // Logged edits / status changes
  if (!isSupabaseConfigured()) {
    for (const e of memory()) if (e.productId === product.id) out.push({ at: e.at, kind: e.summary.startsWith("Status") ? "status" : "edit", text: e.summary });
  } else {
    const { data } = await createAdminClient().from("product_events").select("summary, created_at").eq("product_id", product.id).order("created_at", { ascending: false }).limit(200);
    for (const e of data ?? []) out.push({ at: e.created_at, kind: String(e.summary).startsWith("Status") ? "status" : "edit", text: e.summary });
  }

  // Bidding
  try {
    const { getAuctionRepo } = await import("@/lib/auctions/repo");
    const { lotNumber, topBid } = await import("@/lib/auctions/types");
    const repo = await getAuctionRepo();
    const [all, events] = await Promise.all([repo.list(), repo.listEvents()]);
    const byId = new Map(events.map((e) => [e.id, e]));
    for (const a of all.filter((x) => x.productId === product.id)) {
      const ev = a.eventId ? byId.get(a.eventId) : null;
      const no = a.eventId ? lotNumber(all, a) : null;
      out.push({
        at: a.createdAt,
        kind: "bidding",
        text: `Joined bidding${ev ? ` “${ev.title}”` : ""}${no ? ` · Item #${no}` : ""} · starting bid ${formatPHP(a.startingBid)} · ${when(a.startsAt)} – ${when(a.endsAt)}`,
      });
      if (a.status !== "live") {
        const top = topBid(a);
        out.push({
          at: a.endsAt,
          kind: "bidding",
          text: a.status === "cancelled" ? `Removed from bidding${ev ? ` “${ev.title}”` : ""}` : `Bidding ended${ev ? ` “${ev.title}”` : ""}${top ? ` · high bid ${formatPHP(top.amount)} (${a.bids.length} bid${a.bids.length === 1 ? "" : "s"})` : ev?.kind === "manual" ? "" : " · no bids"}`,
        });
      }
    }
  } catch {
    /* bidding tables not set up */
  }

  // Flash sales
  try {
    const { getFlashRepo } = await import("@/lib/flash/repo");
    const repo = await getFlashRepo();
    const [items, events] = await Promise.all([repo.listItems(), repo.listEvents()]);
    const byId = new Map(events.map((e) => [e.id, e]));
    for (const i of items.filter((x) => x.productId === product.id)) {
      const ev = byId.get(i.eventId);
      if (!ev) continue;
      const price = ev.kind === "group" ? `Mine ${formatPHP(i.salePrice)}${i.stealPrice ? ` / Steal ${formatPHP(i.stealPrice)}` : ""}` : `sale price ${formatPHP(i.salePrice)}`;
      out.push({ at: i.createdAt, kind: "flash", text: `Joined ${ev.kind === "group" ? "group " : ev.kind === "range" ? "price range " : ""}flash sale “${ev.title}” · ${price} · ${when(ev.startsAt)} – ${when(ev.endsAt)}${ev.deletedAt ? " (sale deleted)" : ""}` });
    }
  } catch {
    /* flash tables not set up */
  }

  // Sales / orders
  try {
    const { getAdminRepo } = await import("@/lib/admin/repo");
    const orders = await (await getAdminRepo()).listOrders();
    for (const o of orders) {
      const item = o.items.find((i) => i.productId === product.id);
      if (!item) continue;
      const state = o.status === "cancelled" ? "cancelled" : o.paidAt ? "paid" : "awaiting payment";
      out.push({ at: o.createdAt, kind: "sale", text: `Order ${o.orderNumber} · ${o.fullName || "buyer"} · ${formatPHP(item.price)} · ${state}` });
    }
  } catch {
    /* ignore */
  }

  return out.sort((a, b) => b.at.localeCompare(a.at));
}

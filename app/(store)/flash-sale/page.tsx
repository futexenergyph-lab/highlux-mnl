import type { Metadata } from "next";
import Link from "next/link";
import { Zap } from "lucide-react";
import { listPublicFlashSales } from "@/lib/flash/public";
import { ProductCard } from "@/components/product/product-card";
import { FlashCountdown } from "@/components/flash/flash-countdown";
import { formatPHP } from "@/lib/utils";
import { tierLabel } from "@/lib/flash/types";

const DEFAULT_META: Metadata = { title: "Flash Sale Deals", description: "Limited-time prices on authentic pre-loved luxury — bags, watches, jewelry and more. Only while the timer runs." };

/** A category link (?event=…&tier=19000) previews as "Luxury bags below ₱19,000 — <sale title>". */
export async function generateMetadata({ searchParams }: { searchParams: { event?: string; tier?: string } }): Promise<Metadata> {
  const cap = Number(searchParams.tier);
  if (!searchParams.event || !cap) return DEFAULT_META;
  const sale = (await listPublicFlashSales()).find((s) => s.event.id === searchParams.event);
  if (!sale || !sale.event.tiers.includes(cap)) return DEFAULT_META;
  const count = sale.items.filter((i) => i.tierCap === cap && i.product.status !== "sold").length;
  const title = `Luxury bags below ${tierLabel(cap).replace(" below", "")} — ${sale.event.title}`;
  const description = `${count} authentic pre-loved piece${count === 1 ? "" : "s"} at flash sale prices, all below ${tierLabel(cap).replace(" below", "")}. Limited stocks only.`;
  return { title, description, openGraph: { title, description } };
}
export const dynamic = "force-dynamic";

export default async function FlashSalePage({ searchParams }: { searchParams: { event?: string; tier?: string } }) {
  const all = await listPublicFlashSales();
  // A shared event link (?event=…) shows just that sale; if it has ended, every running sale shows instead.
  const picked = searchParams.event ? all.filter((s) => s.event.id === searchParams.event) : [];
  const sales = picked.length ? picked : all;
  const serverNow = new Date().toISOString();
  const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  return (
    <div className="container py-8 lg:py-12">
      <p className="eyebrow text-gold">Limited time only</p>
      <h1 className="mt-2 font-serif text-4xl text-cream">Flash Sale Deals</h1>
      <p className="mt-2 max-w-xl text-sm text-cream-muted">Special prices on selected authentic pieces, only while the timer runs. Each piece is one of a kind — first to check out gets it.</p>
      {picked.length > 0 && all.length > 1 && (
        <Link href="/flash-sale" className="mt-4 inline-block text-xs uppercase tracking-wider text-gold-light underline-offset-4 hover:underline">See all flash sales</Link>
      )}
      {sales.length === 0 && (
        <div className="mt-10 border border-gold/15 p-12 text-center text-sm text-cream-muted">
          <Zap className="mx-auto mb-3 h-8 w-8 text-gold/60" strokeWidth={1.2} />
          No flash sale right now. Follow us on Facebook to catch the next one.
        </div>
      )}
      {sales.map(({ event, phase, items }) => {
        const group = event.kind === "group";
        const range = event.kind === "range";
        // Price range sales: one section per category ("₱20,000 below"…), lowest first; empty ones are skipped.
        // A shared category link (?tier=19000) shows just that price category.
        const onlyTier = picked.length && Number(searchParams.tier) && event.tiers.includes(Number(searchParams.tier)) ? Number(searchParams.tier) : null;
        const ranges = [
          ...event.tiers.filter((cap) => !onlyTier || cap === onlyTier).map((cap) => ({ label: tierLabel(cap), list: items.filter((i) => i.tierCap === cap) })),
          ...(onlyTier ? [] : [{ label: "More deals", list: items.filter((i) => i.tierCap == null || !event.tiers.includes(i.tierCap)) }]),
        ].filter((r) => r.list.length || onlyTier);
        const grid = (list: typeof items) => (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {list.map(({ product, salePrice, itemNo }) => (
              <li key={product.id} className="min-w-0">
                <p className="mb-1.5 text-center text-[0.65rem] font-bold uppercase tracking-[0.18em] text-gold">Item #{itemNo}</p>
                <ProductCard product={product} />
                {!group && phase === "scheduled" && product.status !== "sold" && (
                  <p className="mt-1 text-center text-xs font-bold text-gold-light">Flash price {formatPHP(salePrice)} from {when(event.startsAt)}</p>
                )}
              </li>
            ))}
          </ul>
        );
        return (
        <section key={event.id} id={`event-${event.id}`} className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gold/20 pb-3">
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-gold">{phase === "live" ? "On now" : "Coming soon"}{group && " · Group flash sale"}{range && " · Price range sale"}</p>
              <h2 className="font-serif text-2xl text-cream">{event.title}</h2>
              <p className="text-xs text-cream-muted">{when(event.startsAt)} – {when(event.endsAt)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {group && event.groupLink && (
                <a href={event.groupLink} target="_blank" rel="noopener noreferrer" className="btn-gold px-4 py-2 text-[0.7rem]">Join group</a>
              )}
              <FlashCountdown
                to={phase === "live" ? event.endsAt : event.startsAt}
                label={phase === "live" ? "Ends in" : "Starts in"}
                serverNow={serverNow}
                className="bg-gold-gradient px-3 py-1.5 text-xs uppercase tracking-wider text-ink"
              />
            </div>
          </div>
          {group && <p className="mt-3 text-sm text-cream-muted">Join the group and comment <span className="font-bold text-gold-light">Mine</span> or <span className="font-bold text-gold-light">Steal</span> on the piece you want.</p>}
          {items.length === 0 ? (
            <p className="mt-4 text-sm text-cream-muted">Pieces will be announced soon.</p>
          ) : range ? (
            <>
            {onlyTier && (
              <Link href={`/flash-sale?event=${event.id}`} className="mt-4 inline-block text-xs uppercase tracking-wider text-gold-light underline-offset-4 hover:underline">See all price categories</Link>
            )}
            {ranges.map(({ label, list }) => (
              <div key={label} className="mt-8">
                <h3 className="border-l-2 border-gold pl-3 font-serif text-xl text-cream">{label}<span className="ml-2 align-middle font-sans text-xs text-cream-dim">{list.length} piece{list.length === 1 ? "" : "s"}</span></h3>
                {list.length ? grid(list) : <p className="mt-4 text-sm text-cream-muted">All pieces in this category are sold. See the other categories.</p>}
              </div>
            ))}
            </>
          ) : (
            grid(items)
          )}
        </section>
        );
      })}
    </div>
  );
}

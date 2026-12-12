import Image from "next/image";
import Link from "next/link";
import { Eye, Plus, Search } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { getAdminRepo } from "@/lib/admin/repo";
import { getAuctionRepo } from "@/lib/auctions/repo";
import { auctionPhase, lotNumber } from "@/lib/auctions/types";
import { biddingItemPost } from "@/lib/auctions/share-post";
import { getFlashRepo } from "@/lib/flash/repo";
import { flashItemPost, rangeItemPost } from "@/lib/flash/posts";
import { flashWindows, liveSales, withFlashPrice } from "@/lib/flash/pricing";
import { allProductViewCounts } from "@/lib/product-views";
import { matchesQuery } from "@/lib/filters";
import { CATEGORIES } from "@/lib/catalog";
import { CONDITION_LABELS } from "@/lib/types";
import { formatPHP } from "@/lib/utils";
import { Badge, PageHeader, Tabs, btnGold, fmtDate, inputCls } from "@/components/admin/ui";
import { StatusMenu } from "@/components/admin/status-menu";
import { SortSelect } from "./sort-select";
import { SearchShareMenu } from "./search-share-menu";
import { SoldDateFilter } from "./sold-date-filter";
import { BulkBanners } from "./bulk-banners";
import { MensList } from "./mens-list";
import { PRODUCT_SORTS } from "./sorts";
import { duplicateGroups } from "@/lib/admin/duplicates";
import type { Product } from "@/lib/types";

export const metadata = { title: "Products" };

const TONE = { available: "green", reserved: "gold", sold: "muted", hidden: "red" } as const;

export default async function ProductsPage({ searchParams }: { searchParams: { status?: string; q?: string; category?: string; sort?: string; soldFrom?: string; soldTo?: string } }) {
  await requireStaff("/admin/products");
  const [all, views, auctions, windows, auctionEvents, flash] = await Promise.all([
    (async () => (await getAdminRepo()).listProducts())(),
    allProductViewCounts(),
    getAuctionRepo().then((r) => r.list()).catch(() => []),
    flashWindows(true),
    getAuctionRepo().then((r) => r.listEvents()).catch(() => []),
    getFlashRepo().then(async (r) => ({ events: await r.listEvents(), items: await r.listItems() })).catch(() => ({ events: [], items: [] })),
  ]);
  // "Share event description + link": the same post the bidding / flash sale event page copies for this piece.
  const liveNow = liveSales(windows);
  const auctionEventById = new Map(auctionEvents.map((e) => [e.id, e]));
  const flashEventById = new Map(flash.events.map((e) => [e.id, e]));
  const eventShareFor = (p: Product): { label: string; path: string; text: string } | null => {
    if (p.status === "sold") return null;
    const a = auctions.find((x) => x.productId === p.id && x.status === "live" && auctionPhase(x) !== "ended");
    if (a) {
      const ev = a.eventId ? auctionEventById.get(a.eventId) : null;
      return {
        label: ev ? `Bidding · ${ev.title}` : "Bidding",
        path: `/bidding/${a.id}`,
        text: biddingItemPost(ev?.title ?? "Live Auction", a.eventId ? lotNumber(auctions, a) : null, p.title, a.startingBid, a.minIncrement, a.startsAt, a.endsAt),
      };
    }
    const now = Date.now();
    for (const it of flash.items.filter((i) => i.productId === p.id)) {
      const ev = flashEventById.get(it.eventId);
      if (!ev || ev.deletedAt || Date.parse(ev.endsAt) <= now) continue;
      const itemNo = flash.items.filter((i) => i.eventId === ev.id).findIndex((i) => i.id === it.id) + 1;
      const path = `/${p.category}/${p.slug}`;
      const text =
        ev.kind === "range"
          ? rangeItemPost(ev, { itemNo, title: p.title, condition: CONDITION_LABELS[p.condition], path, sale: it.salePrice, was: Math.max(p.compareAtPrice ?? 0, p.price), tierCap: it.tierCap })
          : flashItemPost(ev, itemNo, p.title, it.salePrice, it.stealPrice);
      return { label: `Flash sale · ${ev.title}`, path, text };
    }
    return null;
  };
  // Status shown on each row: pieces in a running/upcoming auction show "Bidding", in a flash sale "Flash Sale".
  const inBidding = new Set(auctions.filter((a) => a.status === "live" && auctionPhase(a) !== "ended").map((a) => a.productId));
  const inFlash = new Set(windows.map((w) => w.productId));
  const badge = (p: Product) =>
    p.status === "sold" ? <Badge tone="muted">sold</Badge>
    : inBidding.has(p.id) ? <Badge tone="blue">Bidding</Badge>
    : inFlash.has(p.id) ? <Badge tone="gold">Flash Sale</Badge>
    : <Badge tone={TONE[p.status]}>{p.status}</Badge>;
  const status = searchParams.status ?? "all";
  const q = searchParams.q?.trim() ?? "";
  // "curated" = featured on the homepage's Curated Picks row (and still for sale, like the homepage).
  const inTab = (p: (typeof all)[number], s: string) =>
    s === "all" ? true
    : s === "curated" ? p.featured && p.status !== "sold" && p.status !== "hidden"
    // Bidding / Flash Sale tabs follow the status label; Reserved leaves out pieces held by an auction.
    : s === "bidding" ? p.status !== "sold" && inBidding.has(p.id)
    : s === "flash" ? p.status !== "sold" && !inBidding.has(p.id) && inFlash.has(p.id)
    : s === "reserved" ? p.status === "reserved" && !inBidding.has(p.id)
    : p.status === s;
  const sort = PRODUCT_SORTS.some(([k]) => k === searchParams.sort) ? searchParams.sort! : "newest";
  const compare = (a: Product, b: Product) =>
    sort === "price_desc" ? b.price - a.price || b.createdAt.localeCompare(a.createdAt)
    : sort === "price_asc" ? a.price - b.price || b.createdAt.localeCompare(a.createdAt)
    : sort === "views_desc" ? (views.get(b.id) ?? 0) - (views.get(a.id) ?? 0) || b.createdAt.localeCompare(a.createdAt)
    : sort === "views_asc" ? (views.get(a.id) ?? 0) - (views.get(b.id) ?? 0) || b.createdAt.localeCompare(a.createdAt)
    : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt)
    : b.createdAt.localeCompare(a.createdAt);
  // Sold tab: sold-date range (Manila days), newest sale first unless another sort is picked.
  const isDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const soldFrom = isDay(searchParams.soldFrom);
  const soldTo = isDay(searchParams.soldTo);
  const soldDay = (p: Product) => (p.soldAt ? new Date(p.soldAt).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" }) : "");
  const inSoldRange = (p: Product) => status !== "sold" || ((!soldFrom || (soldDay(p) && soldDay(p) >= soldFrom)) && (!soldTo || (soldDay(p) && soldDay(p) <= soldTo)));
  const list = all
    .filter((p) => inTab(p, status) && inSoldRange(p) && (!searchParams.category || p.category === searchParams.category) && (!q || matchesQuery(p, q)))
    .sort(status === "sold" && sort === "newest" ? (a, b) => (b.soldAt ?? "").localeCompare(a.soldAt ?? "") : status === "sold" && sort === "oldest" ? (a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? "") : compare);
  const soldTotal = status === "sold" ? list.reduce((s, p) => s + p.price, 0) : 0;
  // Duplicates: groups of the same model (not sold), narrowed by the search and category like the other tabs.
  const groups = duplicateGroups(all);
  const shownGroups = groups.filter((g) => g.items.some((p) => (!searchParams.category || p.category === searchParams.category) && (!q || matchesQuery(p, q))));
  // "Download Image Request": available pieces for bulk banner downloads (discounted ones counted).
  const bannerItems = all
    .filter((p) => p.status === "available" && (!searchParams.category || p.category === searchParams.category) && (!q || matchesQuery(p, q)))
    .sort(compare)
    .map((p) => ({ id: p.id, slug: p.slug, title: p.title, brand: p.brand, price: p.price, was: p.compareAtPrice ?? null, image: p.images[0]?.url ?? null }));
  // "Mens": every piece except hidden ones, filtered by the search/category, ticked ones first.
  const mensItems = all
    .filter((p) => p.status !== "hidden" && (!searchParams.category || p.category === searchParams.category) && (!q || matchesQuery(p, q)))
    .sort((a, b) => Number(!!b.forMen) - Number(!!a.forMen) || compare(a, b))
    .map((p) => ({ id: p.id, title: p.title, brand: p.brand, price: p.price, status: p.status, image: p.images[0]?.url ?? null, forMen: !!p.forMen }));
  const count = (s: string) =>
    s === "mens" ? all.filter((p) => p.forMen).length
    : s === "duplicates" ? groups.reduce((n, g) => n + g.items.length, 0)
    : s === "download" ? all.filter((p) => p.status === "available" && p.compareAtPrice && p.compareAtPrice > p.price).length
    : all.filter((p) => inTab(p, s)).length;
  const row = (p: Product, big = false) => (
    <li key={p.id} className={`flex gap-4 p-3 sm:p-4 ${big ? "items-start" : "items-center"}`}>
      <Link href={`/admin/products/${p.id}`} className={`relative shrink-0 overflow-hidden border border-gold/15 bg-ink-50 ${big ? "h-24 w-24" : "h-16 w-16"}`}>
        {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes={big ? "96px" : "64px"} unoptimized className="object-cover" />}
      </Link>
      <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1">
        <span className="block text-[0.6rem] uppercase tracking-[0.16em] text-gold">{p.brand}{p.featured && " · ★ Featured"}</span>
        <span className={`block text-sm text-cream hover:text-gold-light ${big ? "line-clamp-2" : "truncate"}`}>{p.title}</span>
        {big && <span className="block text-sm tabular-nums text-gold-light">{formatPHP(p.price)}</span>}
        {!big && <span className="block text-sm tabular-nums text-gold-light sm:hidden">{formatPHP(p.price)}</span>}
        <span className="block text-xs text-cream-dim">{CONDITION_LABELS[p.condition]} · {p.images.length} photo{p.images.length === 1 ? "" : "s"} · {p.status === "sold" && p.soldAt ? <span className="text-gold-light">sold {fmtDate(p.soldAt)}</span> : <>added {fmtDate(p.createdAt)}</>}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-gold-light/80"><Eye className="h-3.5 w-3.5" /> {(views.get(p.id) ?? 0).toLocaleString("en-PH")} view{views.get(p.id) === 1 ? "" : "s"}</span>
        {big && <span className="mt-1.5 block">{badge(p)}</span>}
      </Link>
      {!big && (
        <div className="hidden text-right sm:block">
          <p className="text-sm text-cream">{formatPHP(p.price)}</p>
          {p.compareAtPrice && <p className="text-xs text-cream-dim line-through">{formatPHP(p.compareAtPrice)}</p>}
        </div>
      )}
      {!big && badge(p)}
      <StatusMenu product={{ id: p.id, title: p.title, status: p.status, category: p.category, slug: p.slug, description: p.description, images: p.images, price: withFlashPrice(p, liveNow).price, brand: p.brand, brandSlug: p.brandSlug, condition: p.condition, inclusions: p.inclusions, eventShare: eventShareFor(p) }} />
    </li>
  );
  const qs = (s: string) => `/admin/products?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}${searchParams.category ? `&category=${searchParams.category}` : ""}${sort !== "newest" ? `&sort=${sort}` : ""}`;

  return (
    <>
      <PageHeader title="Products" description={`${all.length} pieces · each is one of a kind (quantity 1)`} actions={<Link href="/admin/products/new" className={btnGold}><Plus className="h-4 w-4" /> New product</Link>} />
      <Tabs current={status} tabs={["all", "available", "curated", "duplicates", "reserved", "bidding", "flash", "sold", "mens", "download", "hidden"].map((s) => ({ key: s, label: s === "curated" ? "Curated Picks" : s === "download" ? "Download Image Request" : s === "mens" ? "Mens" : s === "flash" ? "Flash Sale" : s, href: qs(s), count: count(s) }))} />
      <form className="mb-5 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="status" value={status} />
        {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
        {status === "sold" && soldFrom && <input type="hidden" name="soldFrom" value={soldFrom} />}
        {status === "sold" && soldTo && <input type="hidden" name="soldTo" value={soldTo} />}
        <div className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream-dim" />
            <input name="q" defaultValue={q} placeholder="Search brand, model…" className={`${inputCls} pl-9`} />
          </div>
          <SearchShareMenu />
        </div>
        <select name="category" defaultValue={searchParams.category ?? ""} className={`${inputCls} sm:w-48`}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.tileTitle}</option>)}
        </select>
        <button className="h-10 border border-gold/40 px-4 text-xs uppercase tracking-wider text-cream hover:border-gold">Filter</button>
      </form>
      {status !== "duplicates" && <SortSelect value={sort} />}
      {status === "sold" && (
        <>
          <SoldDateFilter from={soldFrom} to={soldTo} />
          <p className="-mt-2 mb-4 text-sm text-cream">
            <span className="font-bold">{list.length}</span> sold{(soldFrom || soldTo) && <> · {soldFrom ? fmtDate(`${soldFrom}T12:00:00+08:00`) : "start"} – {soldTo ? fmtDate(`${soldTo}T12:00:00+08:00`) : "today"}</>} · listed value <span className="font-bold text-gold-light">{formatPHP(soldTotal)}</span>
          </p>
        </>
      )}

      {status === "mens" ? (
        <MensList key={`${q}|${searchParams.category ?? ""}`} items={mensItems} />
      ) : status === "download" ? (
        <BulkBanners items={bannerItems} />
      ) : status === "duplicates" ? (
        shownGroups.length === 0 ? (
          <p className="border border-gold/15 p-10 text-center text-sm text-cream-muted">No look-alike listings found. Pieces of the same brand and model show up here.</p>
        ) : (
          <div className="space-y-5">
            <p className="text-xs text-cream-dim">Listings of the same brand and model (sold pieces left out). Compare the photos to tell a double listing from a different piece of the same model.</p>
            {shownGroups.map((g) => (
              <section key={g.key} className="border border-gold/15 bg-ink">
                <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gold/15 px-4 py-3">
                  <h2 className="font-serif text-lg text-cream">{g.label}</h2>
                  <span className="text-xs text-cream-dim">{g.items.length} listings</span>
                  {g.likelyDuplicate && <p className="w-full text-xs text-red-300">Two or more have the same price and condition — check if this piece was listed twice.</p>}
                </header>
                <ul className="divide-y divide-gold/10">{g.items.map((p) => row(p, true))}</ul>
              </section>
            ))}
          </div>
        )
      ) : list.length === 0 ? (
        <p className="border border-gold/15 p-10 text-center text-sm text-cream-muted">No products match.</p>
      ) : (
        <ul className="divide-y divide-gold/10 border border-gold/15 bg-ink">{list.map((p) => row(p))}</ul>
      )}
    </>
  );
}

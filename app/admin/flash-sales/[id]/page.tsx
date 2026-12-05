import Image from "next/image";
import { rangeItemPost } from "@/lib/flash/posts";
import { CONDITION_LABELS } from "@/lib/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { getAdminRepo } from "@/lib/admin/repo";
import { getFlashRepo } from "@/lib/flash/repo";
import { flashViewCounts } from "@/lib/product-views";
import { FLASH_KIND_LABEL, FLASH_LABEL, FLASH_TONE, flashPhase, tierLabel } from "@/lib/flash/types";
import { formatPHP } from "@/lib/utils";
import { modelOnly } from "@/lib/brand-options";
import { Badge, Card, PageHeader, fmtDateTime } from "@/components/admin/ui";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { AddItemForm } from "./add-item-form";
import { DeleteFlashButton, RestoreButton } from "./delete-button";
import { ItemControls } from "./item-row";
import { FlashBulkBanners } from "./bulk-banners";
import { TierMenu } from "./tier-menu";
import { SortableItems } from "./sortable-items";

export const metadata = { title: "Flash sale" };
export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

/** The post shared to the group chat for one piece. {LINK} is filled in by the browser. */
function sharePost(e: { title: string; startsAt: string; endsAt: string; kind: string }, itemNo: number, title: string, mine: number, steal: number | null, tierCap: number | null = null) {
  const group = e.kind === "group";
  return [
    e.title,
    "",
    `🏷 Item #: ${itemNo}`,
    ...(tierCap ? [`💰 ${tierLabel(tierCap)}`] : []),
    title,
    "",
    "Click the link below to view the actual photos and complete description of the item.",
    "",
    "🔗 Listing Link: {LINK}",
    "",
    "‼️FLASH SALE‼️",
    "",
    ...(group ? [`🔴 Mine: ${formatPHP(mine)}`, `🔵 Steal: ${steal ? formatPHP(steal) : ""}`, "", "📌 Commenting steal price means sold!"] : [`🔴 Flash Sale Price: ${formatPHP(mine)}`]),
    "",
    "🗓️ Flash Sale Schedule",
    "",
    `🟢 Starts: ${when(e.startsAt)}`,
    `🔴 Ends: ${when(e.endsAt)}`,
    "",
    "📢 IMPORTANT REMINDER",
    "",
    "Once we received the payment, we can deliver the item same day.",
  ].join("\n");
}

/** Facebook version: item name without the brand, Mine/Steal rules. {LINK} is filled in by the browser. */
function facebookPost(e: { title: string; startsAt: string; endsAt: string }, itemNo: number, model: string, mine: number, steal: number | null) {
  return [
    e.title,
    `🏷 Item #: ${itemNo}`,
    model,
    "",
    "Click the link below to view the actual photos and complete description of the item.",
    "",
    "🔗 Listing Link: {LINK}",
    "",
    `🔴 Mine: ${formatPHP(mine)}`,
    `🔵 Steal: ${steal ? formatPHP(steal) : ""}`,
    "",
    "📌 Commenting steal price means sold!",
    "",
    "🗓️ Flash Sale Schedule",
    "",
    `🟢 Starts: ${when(e.startsAt)}`,
    `🔴 Ends: ${when(e.endsAt)}`,
    "",
    "📢 IMPORTANT REMINDER",
    "",
    "Comment “MINE” to claim the item at the posted MINE price. The first valid MINE wins unless someone comments “STEAL” before bidding closes. Once a STEAL is confirmed, the item is SOLD to that bidder.",
    "",
    "Once we received the payment, we can deliver the item same day.",
  ].join("\n");
}

const STATUS_NOTE = { available: null, reserved: "On hold / in checkout", sold: "Sold", hidden: "Hidden from site" } as const;

export default async function FlashSaleEventPage({ params, searchParams }: { params: { id: string }; searchParams: { created?: string; added?: string; updated?: string } }) {
  await requireStaff(`/admin/flash-sales/${params.id}`);
  const repo = await getFlashRepo();
  const event = await repo.getEvent(params.id).catch(() => null);
  if (!event) notFound();
  const [items, all, opens] = await Promise.all([repo.listItems(event.id), (await getAdminRepo()).listProducts(), flashViewCounts()]);
  const products = new Map(all.map((p) => [p.id, p]));
  const inSale = new Set(items.map((i) => i.productId));
  const options = all
    .filter((p) => p.status === "available" && !inSale.has(p.id))
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((p) => ({ id: p.id, label: p.title, price: p.price, image: p.images[0]?.url ?? null }));
  const bannerItems = items.flatMap((i, n) => {
    const p = products.get(i.productId);
    return p ? [{ itemId: i.id, itemNo: n + 1, productId: p.id, slug: p.slug, title: p.title, image: p.images[0]?.url ?? null }] : [];
  });
  const phase = flashPhase(event);
  const group = event.kind === "group";
  const total = items.reduce((s, i) => s + i.salePrice, 0);
  const range = event.kind === "range";
  const canAdd = phase !== "ended" && !event.deletedAt;
  const was = Object.fromEntries(all.map((p) => [p.id, Math.max(p.compareAtPrice ?? 0, p.price)]));
  // Item # follows the order pieces were added, across every category.
  const numbered = items.map((i, n) => ({ i, n }));
  const renderList = (list: typeof numbered) => (
    <SortableItems eventId={event.id} rows={list.map(({ i, n }) => {
        const p = products.get(i.productId);
        const note = p ? STATUS_NOTE[p.status] : "Deleted piece";
        return { id: i.id, node: (
          <div className="flex gap-3 p-2">
            <span className="relative h-16 w-16 shrink-0 overflow-hidden border border-gold/15 bg-ink-50">
              {p?.images[0] && <Image src={p.images[0].url} alt="" fill sizes="64px" unoptimized className="object-cover" />}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[0.65rem] font-bold uppercase tracking-wider text-gold">Item #{n + 1}</span>
              {p ? (
                <Link href={`/admin/products/${p.id}`} className="block truncate text-sm text-cream hover:text-gold-light">{p.title}</Link>
              ) : (
                <span className="block text-sm text-cream-dim">Deleted piece</span>
              )}
              {note && <span className="block text-xs text-gold-light/80">{note}</span>}
              <span className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-gold-light/80">
                <Eye className="h-3.5 w-3.5" /> {(opens.get(i.id) ?? 0).toLocaleString("en-PH")} link open{opens.get(i.id) === 1 ? "" : "s"}
              </span>
              <ItemControls
                saleProductId={p && p.status !== "sold" ? p.id : undefined}
                saleBanner={p && !group ? { productId: p.id, slug: p.slug } : undefined}
                salePost={p && range ? { path: `/${p.category}/${p.slug}`, text: rangeItemPost(event, { itemNo: n + 1, title: p.title, condition: CONDITION_LABELS[p.condition], path: `/${p.category}/${p.slug}`, sale: i.salePrice, was: Math.max(p.compareAtPrice ?? 0, p.price), tierCap: i.tierCap }) } : undefined}
                share={p ? { path: `/${p.category}/${p.slug}`, text: sharePost(event, n + 1, p.title, i.salePrice, i.stealPrice, range ? i.tierCap : null) } : undefined}
                facebook={p && group ? { productId: p.id, slug: p.slug, path: `/${p.category}/${p.slug}`, text: facebookPost(event, n + 1, modelOnly(p.title, p.brand), i.salePrice, i.stealPrice) } : undefined}
                eventId={event.id} itemId={i.id} title={p?.title ?? "Deleted piece"} salePrice={i.salePrice} stealPrice={i.stealPrice} group={group} current={p?.price ?? i.salePrice} was={Math.max(p?.compareAtPrice ?? 0, p?.price ?? i.salePrice)} />
            </div>
          </div>
        ) };
      })} />
  );

  return (
    <>
      <Link href="/admin/flash-sales" className="mb-4 inline-flex items-center gap-1 text-xs uppercase tracking-wider text-cream-muted hover:text-gold-light"><ArrowLeft className="h-3.5 w-3.5" /> Flash Sale Deals</Link>
      <PageHeader title={event.title} titleAddon={<Badge tone={FLASH_TONE[phase]}>{FLASH_LABEL[phase]}</Badge>} description={`${FLASH_KIND_LABEL[event.kind]} · ${fmtDateTime(event.startsAt)} – ${fmtDateTime(event.endsAt)}`} />
      {event.deletedAt && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-100">
          <span>This flash sale is deleted — it doesn&rsquo;t show on the site.</span>
          <RestoreButton id={event.id} />
        </div>
      )}
      {searchParams.created && <p role="status" className="mb-5 border border-gold/40 bg-gold/[0.06] p-3 text-sm text-cream">Flash sale created. Now add the pieces and their sale prices.</p>}
      {searchParams.updated && <p role="status" className="mb-5 border border-gold/40 bg-gold/[0.06] p-3 text-sm text-cream">Flash sale updated.</p>}
      {searchParams.added && <p role="status" className="mb-5 border border-gold/40 bg-gold/[0.06] p-3 text-sm text-cream">Piece added to the flash sale.</p>}

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {range ? (
            <>
              {event.tiers.length === 0 && <p className="border border-gold/15 p-4 text-sm text-cream-muted">No price categories yet. Tap <span className="text-gold-light">Edit</span> to add them (e.g. ₱20,000 below).</p>}
              {event.tiers.map((cap) => {
                const list = numbered.filter(({ i }) => i.tierCap === cap);
                return (
                  <Card
                    key={cap}
                    title={`${tierLabel(cap)} (${list.length})`}
                    actions={
                      <TierMenu
                        eventId={event.id}
                        eventTitle={event.title}
                        cap={cap}
                        items={list.flatMap(({ i, n }) => {
                          const p = products.get(i.productId);
                          return p && p.status !== "sold" ? [{ itemId: i.id, itemNo: n + 1, productId: p.id, slug: p.slug }] : [];
                        })}
                      />
                    }
                  >
                    {canAdd && (
                      <details className="mb-4 border border-gold/20 bg-gold/[0.03] p-3" open={list.length === 0}>
                        <summary className="cursor-pointer text-xs uppercase tracking-wider text-gold-light">+ Add a piece to {tierLabel(cap)}</summary>
                        <div className="mt-3">
                          <AddItemForm key={items.length} eventId={event.id} items={options} was={was} tierCap={cap} />
                        </div>
                      </details>
                    )}
                    {list.length === 0 ? <p className="text-sm text-cream-muted">No pieces in this category yet.</p> : renderList(list)}
                  </Card>
                );
              })}
              {numbered.some(({ i }) => i.tierCap == null || !event.tiers.includes(i.tierCap)) && (
                <Card title="Other pieces">{renderList(numbered.filter(({ i }) => i.tierCap == null || !event.tiers.includes(i.tierCap)))}</Card>
              )}
              {items.length > 0 && (
                <Card title={`Banners (${items.length} pieces)`}>
                  <FlashBulkBanners group={false} items={bannerItems} compact />
                </Card>
              )}
            </>
          ) : (
            <>
              {canAdd && (
                <Card title="Add a piece">
                  <AddItemForm key={items.length} eventId={event.id} items={options} was={was} group={group} />
                </Card>
              )}
              <Card title={`Pieces on flash sale (${items.length})`}>
                {items.length > 0 && (
                  <div className="-mt-2 mb-3">
                    <FlashBulkBanners group={group} items={bannerItems} compact />
                  </div>
                )}
                {items.length === 0 ? <p className="text-sm text-cream-muted">No pieces yet.</p> : renderList(numbered)}
              </Card>
            </>
          )}
        </div>

        <div className="space-y-5">
          <Card title="Summary">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">Status</dt><dd><Badge tone={FLASH_TONE[phase]}>{FLASH_LABEL[phase]}</Badge></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">Starts</dt><dd className="text-right text-cream">{fmtDateTime(event.startsAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">Ends</dt><dd className="text-right text-cream">{fmtDateTime(event.endsAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">Pieces</dt><dd className="text-cream">{items.length}</dd></div>
              {range && <div className="flex justify-between gap-3"><dt className="shrink-0 text-cream-dim">Categories</dt><dd className="text-right text-cream">{event.tiers.map(tierLabel).join(" · ") || "—"}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">Link opens (all items)</dt><dd className="tabular-nums text-cream">{items.reduce((s, i) => s + (opens.get(i.id) ?? 0), 0).toLocaleString("en-PH")}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-cream-dim">{group ? "Total at Mine prices" : "Total at sale prices"}</dt><dd className="tabular-nums text-gold-light">{formatPHP(total)}</dd></div>
              {group && (
                <div className="flex justify-between gap-3"><dt className="shrink-0 text-cream-dim">Group link</dt><dd className="min-w-0 truncate text-right">{event.groupLink ? <a href={event.groupLink} target="_blank" rel="noopener noreferrer" className="text-gold-light underline">{event.groupLink.replace(/^https?:\/\//, "")}</a> : <span className="text-red-300">Not set — Edit to add it</span>}</dd></div>
              )}
            </dl>
            <p className="mt-3 text-xs text-cream-dim">
              {group
                ? "Selling happens in the group: customers comment Mine or Steal. The website shows the Mine and Steal prices with a Join group button; the shop's regular price doesn't change."
                : range
                ? "Pieces are grouped by price category on the Flash Sale page. Between the start and the end, each piece shows its sale price in the shop and checkout charges it; afterwards the regular prices come back by themselves."
                : "Between the start and the end, these pieces show their sale price in the shop and checkout charges it. When the sale ends, the regular prices come back by themselves."}
            </p>
          </Card>
          <Card title="Share">
            <CopyLinkButton path={`/flash-sale?event=${event.id}`} label="Copy flash sale page link" />
            <p className="mt-2 text-xs text-cream-dim">Opens the Flash Sale page with a countdown and every piece on sale.</p>
            <FlashBulkBanners group={group} items={bannerItems} />
            <p className="mt-2 text-xs text-cream-dim">Choose the kind of banner and the pieces, then save them all at once.</p>
          </Card>
          <Link href={`/admin/flash-sales/${event.id}/edit`} className="flex h-10 items-center justify-center border border-gold/40 text-xs uppercase tracking-wider text-cream hover:border-gold">{group ? "Edit title, times or group link" : range ? "Edit title, times or categories" : "Edit title or times"}</Link>
          {!event.deletedAt && <DeleteFlashButton id={event.id} title={event.title} />}
        </div>
      </div>
    </>
  );
}

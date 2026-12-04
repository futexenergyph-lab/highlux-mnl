import Link from "next/link";
import { Plus, Tags, Users, Zap } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { FlashMenu } from "./flash-menu";
import { getFlashRepo } from "@/lib/flash/repo";
import { getAdminRepo } from "@/lib/admin/repo";
import { rangeEventPost } from "@/lib/flash/posts";
import { CONDITION_LABELS } from "@/lib/types";
import { FLASH_KIND_SHORT, FLASH_LABEL, FLASH_TONE, flashPhase, type FlashPhase } from "@/lib/flash/types";
import { Badge, PageHeader, Tabs, btnGold, btnOutline, fmtDateTime } from "@/components/admin/ui";

export const metadata = { title: "Flash Sale Deals" };
export const dynamic = "force-dynamic";

export default async function FlashSalesPage({ searchParams }: { searchParams: { tab?: string } }) {
  await requireStaff("/admin/flash-sales");
  const repo = await getFlashRepo();
  const [events, items, products] = await Promise.all([repo.listEvents().catch(() => null), repo.listItems().catch(() => []), getAdminRepo().then((r) => r.listProducts())]);
  const byId = new Map(products.map((p) => [p.id, p]));
  /** Price range sales: one post listing every unsold piece by category (Item # = order added). */
  const rangePostFor = (e: NonNullable<typeof events>[number]) =>
    rangeEventPost(
      e,
      e.tiers,
      items
        .filter((i) => i.eventId === e.id)
        .flatMap((i, n) => {
          const p = byId.get(i.productId);
          return p && p.status !== "sold"
            ? [{ itemNo: n + 1, title: p.title, condition: CONDITION_LABELS[p.condition], path: `/${p.category}/${p.slug}`, sale: i.salePrice, was: Math.max(p.compareAtPrice ?? 0, p.price), tierCap: i.tierCap }]
            : [];
        }),
    );
  const order: Record<FlashPhase, number> = { live: 0, scheduled: 1, ended: 2 };
  const tab = searchParams.tab === "deleted" ? "deleted" : "active";
  const deletedCount = (events ?? []).filter((e) => e.deletedAt).length;
  const rows = (events ?? [])
    .filter((e) => (tab === "deleted" ? !!e.deletedAt : !e.deletedAt))
    .map((e) => ({ e, phase: flashPhase(e), n: items.filter((i) => i.eventId === e.id).length }))
    .sort((a, b) => order[a.phase] - order[b.phase] || (a.phase === "ended" ? b.e.endsAt.localeCompare(a.e.endsAt) : a.e.startsAt.localeCompare(b.e.startsAt)));

  return (
    <>
      <PageHeader
        title="Flash Sale Deals"
        description="Put pieces on sale for a set time. The sale price shows and is charged only between the start and the end."
        actions={
          <>
            <Link href="/admin/flash-sales/new?kind=website" className={btnGold}><Plus className="h-4 w-4" /> Website flash sale</Link>
            <Link href="/admin/flash-sales/new?kind=group" className={btnOutline}><Users className="h-4 w-4" /> Group flash sale</Link>
            <Link href="/admin/flash-sales/new?kind=range" className={btnOutline}><Tags className="h-4 w-4" /> Price range flash sale</Link>
          </>
        }
      />
      {events === null && (
        <p className="mb-5 border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">Flash sales need a one-time database update — run <code>supabase/migrations/20261111000018_flash_sales.sql</code> in the Supabase SQL Editor.</p>
      )}
      <Tabs
        current={tab}
        tabs={[
          { key: "active", label: "Flash sales", href: "/admin/flash-sales", count: (events ?? []).length - deletedCount },
          { key: "deleted", label: "Deleted", href: "/admin/flash-sales?tab=deleted", count: deletedCount },
        ]}
      />
      {tab === "deleted" && rows.length > 0 && <p className="mb-3 text-xs text-cream-dim">Deleted flash sales don&rsquo;t show on the site. Tap ⋮ → Restore to bring one back with its pieces and prices.</p>}
      {rows.length === 0 && tab === "deleted" ? (
        <p className="border border-gold/15 p-10 text-center text-sm text-cream-muted">Nothing deleted. When you delete a flash sale it waits here so you can restore it.</p>
      ) : rows.length === 0 ? (
        <div className="border border-gold/15 p-10 text-center text-sm text-cream-muted">
          <Zap className="mx-auto mb-3 h-8 w-8 text-gold/60" strokeWidth={1.2} />
          No flash sales yet. Tap <span className="text-gold-light">Website flash sale</span>, <span className="text-gold-light">Group flash sale</span> or <span className="text-gold-light">Price range flash sale</span> to set one up.
        </div>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {rows.map(({ e, phase, n }) => (
            <li key={e.id} className="flex items-center border border-gold/20 bg-ink hover:border-gold">
              <Link href={`/admin/flash-sales/${e.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-3">
                <Zap className="h-6 w-6 shrink-0 text-gold" strokeWidth={1.2} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-cream">{e.title}</span>
                  <span className="block text-xs text-cream-dim">{FLASH_KIND_SHORT[e.kind] ?? "Website"} · {fmtDateTime(e.startsAt)} – {fmtDateTime(e.endsAt)} · {n} piece{n === 1 ? "" : "s"}</span>
                </span>
                {e.deletedAt ? <Badge tone="red">Deleted</Badge> : <Badge tone={FLASH_TONE[phase]}>{FLASH_LABEL[phase]}</Badge>}
              </Link>
              <FlashMenu id={e.id} title={e.title} pieces={n} deleted={!!e.deletedAt} schedule={e.kind === "group" ? { startsAt: e.startsAt, endsAt: e.endsAt } : undefined} rangePost={e.kind === "range" && !e.deletedAt ? rangePostFor(e) : undefined} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

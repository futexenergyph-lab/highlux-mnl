import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/admin/auth";
import { listRequests, type ChangeRequest } from "@/lib/admin/approvals";
import { getAdminRepo } from "@/lib/admin/repo";
import { PageHeader } from "@/components/admin/ui";
import { formatPHP } from "@/lib/utils";
import { DecideButtons } from "./decide-buttons";

export const metadata = { title: "Approvals" };
export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

function Change({ r }: { r: ChangeRequest }) {
  if (r.kind === "delete") return <p className="text-sm text-red-500">Delete this listing</p>;
  const priceChanged = r.price !== r.oldPrice;
  const wasChanged = r.compareAtPrice !== r.oldCompareAtPrice;
  return (
    <div className="space-y-0.5 text-sm">
      {priceChanged && (
        <p>
          Price: <span className="text-cream-dim line-through">{r.oldPrice != null ? formatPHP(r.oldPrice) : "—"}</span> → <span className="font-semibold text-gold-light">{r.price != null ? formatPHP(r.price) : "—"}</span>
        </p>
      )}
      {wasChanged && (
        <p>
          Was price: <span className="text-cream-dim line-through">{r.oldCompareAtPrice != null ? formatPHP(r.oldCompareAtPrice) : "none"}</span> → <span className="font-semibold text-gold-light">{r.compareAtPrice != null ? formatPHP(r.compareAtPrice) : "none"}</span>
        </p>
      )}
    </div>
  );
}

/** Owner only: price changes and listing deletes requested by admins, to approve or reject. */
export default async function ApprovalsPage() {
  const staff = await requireStaff("/admin/approvals");
  if (!staff.owner) redirect("/admin");
  const [requests, products] = await Promise.all([listRequests(), (await getAdminRepo()).listProducts()]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const pending = requests.filter((r) => r.status === "pending");
  const done = requests.filter((r) => r.status !== "pending").slice(0, 30);
  const row = (r: ChangeRequest, open: boolean) => {
    const p = byId.get(r.productId);
    const img = p?.images[0]?.url;
    return (
      <li key={r.id} className="border border-gold/15 bg-ink p-4">
        <div className="flex gap-3">
          <span className="relative h-16 w-16 shrink-0 overflow-hidden border border-gold/15 bg-ink-50">
            {img && <Image src={img} alt="" fill sizes="64px" unoptimized={img.endsWith(".svg")} className="object-cover" />}
          </span>
          <div className="min-w-0 flex-1">
            {p ? (
              <Link href={`/admin/products/${p.id}`} className="block truncate text-cream underline-offset-4 hover:underline">{p.title}</Link>
            ) : (
              <span className="block truncate text-cream-dim">{r.productTitle} (deleted)</span>
            )}
            <Change r={r} />
            <p className="mt-1 text-xs text-cream-dim">
              Requested by {r.requestedBy} · {when(r.createdAt)}
              {!open && ` · ${r.status === "approved" ? "✓ Approved" : "✕ Rejected"}${r.decidedBy ? ` by ${r.decidedBy}` : ""}`}
            </p>
          </div>
        </div>
        {open && <DecideButtons id={r.id} kind={r.kind} />}
      </li>
    );
  };
  return (
    <>
      <PageHeader title="Approvals" description="Price changes and listing deletes from admins wait here until you approve or reject them." />
      {pending.length === 0 ? (
        <p className="mb-8 border border-gold/15 p-8 text-center text-sm text-cream-muted">Nothing waiting for approval.</p>
      ) : (
        <ul className="mb-8 space-y-3">{pending.map((r) => row(r, true))}</ul>
      )}
      {done.length > 0 && (
        <>
          <h2 className="mb-3 text-[0.7rem] uppercase tracking-[0.16em] text-gold">Recently decided</h2>
          <ul className="space-y-3 opacity-80">{done.map((r) => row(r, false))}</ul>
        </>
      )}
    </>
  );
}

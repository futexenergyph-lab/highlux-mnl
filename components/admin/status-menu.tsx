"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, Loader2, MoreVertical, Trash2 } from "lucide-react";
import { deleteProductAction, setProductStatusAction } from "@/app/admin/products/actions";
import { captionWithLink, copyText } from "@/lib/client/clipboard";
import { brandlessSlug, stripBrand } from "@/lib/brandless";
import { formatPHP } from "@/lib/utils";
import { CONDITION_LABELS, INCLUSION_LABELS, type ConditionGrade, type Inclusion, type ProductStatus } from "@/lib/types";
import { boldText } from "@/lib/client/fancy-text";
import { ProductHistoryDialog } from "./product-history";
import { downloadBanner, downloadCover, downloadPhotos } from "./download-photos-button";

export interface MenuProduct {
  id: string;
  title: string;
  status: ProductStatus;
  category: string;
  slug: string;
  description?: string | null;
  images: { url: string }[];
  /** Set when the piece is in a running/upcoming bidding or flash sale: the same post as that event's share option. */
  /** Price as shown on the site (flash price while a sale runs), for the Facebook copy. */
  price?: number;
  brand?: string;
  brandSlug?: string;
  condition?: ConditionGrade;
  inclusions?: Inclusion[];
  eventShare?: { label: string; path: string; text: string } | null;
}

/** "Box, dust bag and strap" — first item capitalised, the rest lower case. */
function inclusionList(list: Inclusion[]) {
  const names = list.map((x, i) => (i === 0 ? INCLUSION_LABELS[x] : INCLUSION_LABELS[x].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())));
  if (!names.length) return "None";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "Copy + Link (Facebook)": bold title, condition / inclusions, bold price, brand-free link and the reseller note. */
function facebookPost(p: MenuProduct) {
  const brand = p.brand ?? "";
  const path = `/${p.category}/${brandlessSlug({ slug: p.slug, brand, brandSlug: p.brandSlug ?? "" })}`;
  const condition = p.condition ? CONDITION_LABELS[p.condition] : "";
  return [
    boldText(stripBrand(p.title.trim(), brand, p.brandSlug ?? "")),
    "",
    ...(condition ? [`• Condition: ${condition.charAt(0) + condition.slice(1).toLowerCase()}`] : []),
    `• Inclusions: ${inclusionList(p.inclusions ?? [])}`,
    "• Third-party authentication available",
    "",
    ...(p.price != null ? [boldText(`Price: ${formatPHP(p.price)}`), ""] : []),
    "View actual photos and complete product details:",
    `🔗 ${window.location.origin}${path}`,
    "",
    "Meet-up and nationwide shipping available.",
    "",
    "HIGHLUX is an independent luxury reseller and is not affiliated with or endorsed by the brand featured.",
  ]
    .map((line) => (line.startsWith("🔗") ? line : stripBrand(line, brand, p.brandSlug ?? "")))
    .join("\n");
}

const itemCls = "cursor-pointer px-3 py-1.5 text-[0.8rem] leading-snug text-cream outline-none data-[highlighted]:bg-gold/10 data-[highlighted]:text-gold-light data-[disabled]:cursor-default data-[disabled]:opacity-40";

/** Quick actions from the product list. "Mark sold" on an available piece opens Manual purchase with it chosen. */
export function StatusMenu({ product: p }: { product: MenuProduct }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [flash, setFlash] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [history, setHistory] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const done = (msg: string, ms = 2000) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), ms);
  };
  // A note shown instead of the usual "saved" message (e.g. some photos only had the watermarked copy).
  const noteRef = React.useRef<string | null>(null);
  const note = (msg: string) => (noteRef.current = msg);
  const run = async (ok: string, fail: string, fn: () => Promise<"done" | "cancelled">) => {
    setBusy(true);
    noteRef.current = null;
    try {
      if ((await fn()) === "done") done(noteRef.current ?? ok, noteRef.current ? 5000 : 2000);
    } catch {
      alert(fail);
    }
    setBusy(false);
  };
  const setStatus = async (to: "available" | "reserved" | "sold" | "hidden") => {
    setBusy(true);
    const res = await setProductStatusAction(p.id, to);
    setBusy(false);
    if (res.error) alert(res.error);
    router.refresh();
  };
  const remove = async () => {
    setBusy(true);
    setDeleteError(null);
    const res = await deleteProductAction(p.id);
    setBusy(false);
    if (res.error) return setDeleteError(res.error);
    setConfirmDelete(false);
    if (res.pending) return done(res.pending, 4000);
    router.refresh();
  };

  return (
    <div className="relative">
      {flash && <span className="absolute bottom-full right-0 z-10 mb-1 flex w-max max-w-[16rem] items-start gap-1 border border-gold/40 bg-ink px-2 py-1 text-[0.65rem] text-gold-light"><Check className="h-3 w-3" /> {flash}</span>}
      <Dropdown.Root>
        <Dropdown.Trigger className="p-2 text-cream-muted hover:text-cream" aria-label="Product actions">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content align="end" sideOffset={4} collisionPadding={8} className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto border border-gold/25 bg-ink py-1 shadow-luxe">
            {p.status !== "available" && <Dropdown.Item onSelect={() => setStatus("available")} className={itemCls}>Mark available</Dropdown.Item>}
            {p.status === "available" && (
              <Dropdown.Item onSelect={() => router.push(`/admin/purchases/new?product=${p.id}`)} className={itemCls}>Mark as sold – Record Sale</Dropdown.Item>
            )}
            {p.status === "available" && <Dropdown.Item onSelect={() => setStatus("reserved")} className={itemCls}>Reserve</Dropdown.Item>}
            {p.status === "reserved" && (
              <Dropdown.Item onSelect={() => router.push(`/admin/purchases/new?product=${p.id}`)} className={itemCls}>Mark as sold – Record Sale</Dropdown.Item>
            )}
            {p.status !== "hidden" && <Dropdown.Item onSelect={() => setStatus("hidden")} className={itemCls}>Hide from site</Dropdown.Item>}
            <Dropdown.Item onSelect={() => window.open(`/${p.category}/${p.slug}`, "_blank", "noopener")} className={itemCls}>Preview site listing</Dropdown.Item>
            <Dropdown.Item onSelect={() => setHistory(true)} className={itemCls}>Product history</Dropdown.Item>
            <Dropdown.Separator className="my-0.5 h-px bg-gold/15" />
            <Dropdown.Item
              disabled={!p.images.length}
              onSelect={() =>
                run("Cover saved", "Couldn't make the cover — try again.", () =>
                  downloadCover(p.id, p.slug, () => note("Saved — this photo only has the watermarked copy (uploaded before clean copies were kept)")),
                )
              }
              className={itemCls}
            >
              Download cover (no watermark)
            </Dropdown.Item>
            <Dropdown.Item
              disabled={!p.images.length}
              onSelect={() =>
                run("Photos saved", "Couldn't download the photos — try again.", () =>
                  downloadPhotos(p.images, p.slug, { clean: true, onWatermarked: (n) => note(`Saved — ${n} of ${p.images.length} only have the watermarked copy (uploaded before clean copies were kept)`) }),
                )
              }
              className={itemCls}
            >
              All photos – no watermark ({p.images.length})
            </Dropdown.Item>
            <Dropdown.Item
              disabled={!p.images.length}
              onSelect={() => run("Photos saved", "Couldn't download the photos — try again.", () => downloadPhotos(p.images, p.slug))}
              className={itemCls}
            >
              All photos – with watermark ({p.images.length})
            </Dropdown.Item>
            <Dropdown.Separator className="my-0.5 h-px bg-gold/15" />
            {(["fbad", "was", "sale"] as const).map((type) => (
              <Dropdown.Item
                key={type}
                onSelect={() => run("Banner saved", "Couldn't make the banner — try again.", () => downloadBanner(p.id, p.slug, type))}
                className={itemCls}
              >
                {type === "fbad" ? "Banner (Facebook Ads)" : type === "was" ? "Banner + Was Price" : "Banner + Sale Price"}
              </Dropdown.Item>
            ))}
            <Dropdown.Separator className="my-0.5 h-px bg-gold/15" />
            {p.eventShare && (
              <Dropdown.Item
                onSelect={async () => {
                  const share = p.eventShare!;
                  const origin = window.location.origin;
                  fetch(share.path).catch(() => {}); // warm the page so the link preview loads fast
                  await copyText(share.text.replace("{LINK}", `${origin}${share.path}`).replace("{GUIDELINES}", `${origin}/bidding/guidelines`).replaceAll("{ORIGIN}", origin));
                  done("Event post copied");
                }}
                className={`${itemCls} !text-sky-600 data-[highlighted]:!text-sky-700`}
              >
                Share event description + link
                <span className="block text-[0.68rem] text-sky-600/80">{p.eventShare.label}</span>
              </Dropdown.Item>
            )}
            <Dropdown.Item
              onSelect={async () => {
                await copyText(captionWithLink(`/${p.category}/${p.slug}`));
                done("Link copied");
              }}
              className={itemCls}
            >
              Copy listing link
            </Dropdown.Item>
            <Dropdown.Item
              onSelect={async () => {
                await copyText(captionWithLink(`/${p.category}/${p.slug}`, p.description));
                done("Copied");
              }}
              className={itemCls}
            >
              Copy description + link
            </Dropdown.Item>
            <Dropdown.Item
              onSelect={async () => {
                await copyText(captionWithLink(`/${p.category}/${p.slug}/regular`, p.description));
                done("Copied (regular listing)");
              }}
              className={itemCls}
            >
              Copy description + link (Regular)
            </Dropdown.Item>
            <Dropdown.Item
              onSelect={async () => {
                await copyText(facebookPost(p));
                done("Facebook post copied");
              }}
              className={itemCls}
            >
              Copy + Link (Facebook)
            </Dropdown.Item>
            <Dropdown.Separator className="my-0.5 h-px bg-gold/15" />
            <Dropdown.Item onSelect={() => setConfirmDelete(true)} className={`${itemCls} !text-red-400 data-[highlighted]:bg-red-500/10`}>
              Delete listing
            </Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
      {history && <ProductHistoryDialog id={p.id} title={p.title} onClose={() => setHistory(false)} />}
      {confirmDelete && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center" onClick={() => !busy && setConfirmDelete(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby={`del-${p.id}`} className="w-full max-w-sm border border-red-400/40 bg-ink p-5 shadow-luxe" onClick={(e) => e.stopPropagation()}>
            <h2 id={`del-${p.id}`} className="font-serif text-xl text-cream">Delete this listing?</h2>
            <p className="mt-2 text-sm text-cream">{p.title}</p>
            <p className="mt-2 text-xs text-cream-muted">It will be removed from the site and admin for good. This can&rsquo;t be undone. To take it down only for now, use Hide from site instead.</p>
            {deleteError && <p role="alert" className="mt-3 border border-red-400/40 bg-red-500/10 p-2 text-xs text-red-200">{deleteError}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirmDelete(false)} className="h-11 border border-gold/40 text-xs uppercase tracking-wider text-cream hover:border-gold disabled:opacity-50">Cancel</button>
              <button type="button" disabled={busy} onClick={remove} className="flex h-11 items-center justify-center gap-2 bg-red-600 text-xs font-semibold uppercase tracking-wider text-white hover:bg-red-500 disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

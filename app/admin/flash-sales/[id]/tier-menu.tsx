"use client";
import * as React from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, Loader2, MoreVertical } from "lucide-react";
import { copyText } from "@/lib/client/clipboard";
import { boldText } from "@/lib/client/fancy-text";
import { saveFiles } from "@/components/admin/download-photos-button";

const itemCls = "cursor-pointer px-3 py-2 text-[0.8rem] text-cream outline-none data-[highlighted]:bg-gold/10 data-[highlighted]:text-gold-light data-[disabled]:opacity-40";
const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
const short = (n: number) => (n >= 1000 && n % 1000 === 0 ? `₱${n / 1000}K` : peso(n));

/** Facebook-ready post for one price category, with a link that opens only this category. */
function categoryPost(eventTitle: string, cap: number, link: string) {
  const b = boldText;
  return [
    `🚨 ${b(`FLASH SALE: LUXURY BAGS BELOW ${peso(cap)}!`)} 🚨`,
    "",
    `✨ ${eventTitle} is here! Treat yourself or your loved ones to authentic designer bags without breaking the bank!`,
    "",
    `✨ ${b(`ALL ITEMS BELOW ${short(cap)}!`)}`,
    "🛍️ Guaranteed authentic",
    "💯 Money-back guarantee if proven fake",
    "📦 Nationwide shipping available",
    "📍 Meet-up and pick-up available",
    "",
    `🔗 Shop the ${short(cap)} deals: ${link}`,
    "",
    `${b("LIMITED STOCKS ONLY!")} Unahan na sa pag-MINE! ❤️`,
    "",
    "📩 Send us a message to secure your dream luxury bag!",
    "",
    b("HIGHLUX MNL"),
    "Authentic Luxury, Timeless Investment.",
    "",
    "#HighluxMNL #FlashSale",
  ].join("\n");
}

/** ⋮ on a price category: download every banner in it, or copy its Facebook post + category-only link. */
export function TierMenu({ eventId, eventTitle, cap, items }: { eventId: string; eventTitle: string; cap: number; items: { itemId: string; itemNo: number; productId: string; slug: string }[] }) {
  const [busy, setBusy] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<string | null>(null);
  const done = (m: string) => {
    setFlash(m);
    setTimeout(() => setFlash(null), 2500);
  };

  const downloadAll = async () => {
    if (!items.length) return;
    let made = 0;
    setBusy(`0/${items.length}`);
    const files: File[] = new Array(items.length);
    let next = 0;
    try {
      await Promise.all(
        Array.from({ length: Math.min(3, items.length) }, async () => {
          while (next < items.length) {
            const k = next++;
            const it = items[k];
            const res = await fetch(`/api/admin/banner?id=${encodeURIComponent(it.productId)}&type=sale&item=${encodeURIComponent(it.itemId)}`);
            if (!res.ok) throw new Error(`Item #${it.itemNo}`);
            files[k] = new File([await res.blob()], `item-${String(it.itemNo).padStart(2, "0")}-${it.slug}-sale-banner.jpg`, { type: "image/jpeg" });
            setBusy(`${++made}/${items.length}`);
          }
        }),
      );
      if ((await saveFiles(files)) === "done") done(`${files.length} banners saved`);
    } catch (e) {
      alert(`Couldn't make the banner for ${(e as Error).message}. Try again.`);
    }
    setBusy(null);
  };

  const share = async () => {
    const path = `/flash-sale?event=${eventId}&tier=${cap}`;
    fetch(path).catch(() => {}); // warm the page so the link preview loads fast
    await copyText(categoryPost(eventTitle, cap, `${window.location.origin}${path}`));
    done("Post copied");
  };

  return (
    <div className="relative">
      {flash && <span className="absolute bottom-full right-0 z-10 mb-1 flex items-center gap-1 whitespace-nowrap border border-gold/40 bg-ink px-2 py-1 text-[0.65rem] normal-case tracking-normal text-gold-light"><Check className="h-3 w-3" /> {flash}</span>}
      <Dropdown.Root>
        <Dropdown.Trigger className="-mr-2 flex items-center gap-1 p-2 text-cream-muted hover:text-cream" aria-label="Category actions">
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /><span className="text-[0.65rem] tracking-normal">{busy}</span></> : <MoreVertical className="h-4 w-4" />}
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content align="end" collisionPadding={8} className="z-50 w-72 max-w-[calc(100vw-1rem)] border border-gold/25 bg-ink py-1 shadow-luxe">
            <Dropdown.Item disabled={!items.length || !!busy} onSelect={downloadAll} className={itemCls}>Download all Banner + Sale Price ({items.length})</Dropdown.Item>
            <Dropdown.Item onSelect={share} className={itemCls}>Share description + link (this category)</Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </div>
  );
}

import Link from "next/link";
import { productHref } from "@/lib/catalog";
import { CONDITION_LABELS, type Product } from "@/lib/types";
import { cn, formatPHP } from "@/lib/utils";
import { WishlistButton } from "@/components/wishlist/wishlist-button";
import { AuthenticityBadge } from "./authenticity-badge";
import { CardSlideshow } from "./card-slideshow";

export function StatusBadge({ status }: { status: Product["status"] }) {
  if (status === "available" || status === "hidden") return null;
  return (
    <span
      className={cn(
        "absolute left-3 top-3 z-10 px-2.5 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-[0.2em]",
        status === "sold" ? "bg-cream text-ink" : "border border-gold bg-ink/80 text-gold-light",
      )}
    >
      {status === "sold" ? "Sold" : "Reserved"}
    </span>
  );
}

/** Shop/category/related grids use the same marble-style card as the homepage. */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  return <MarbleCard product={product} priority={priority} />;
}

export function ClassicProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const img = product.images[0];
  const sold = product.status === "sold";
  // Group flash sale: the shop price stays hidden; only Was, Mine and Steal show.
  const group = !sold && product.groupSale ? product.groupSale : null;
  return (
    <Link href={productHref(product)} className="group block">
      <div className="relative aspect-square overflow-hidden border border-gold/15 bg-ink-50 transition-colors duration-500 group-hover:border-gold/50">
        <StatusBadge status={product.status} />
        {img && <CardSlideshow images={product.images} title={product.title} priority={priority} sold={sold} />}
        <WishlistButton
          productId={product.id}
          className="absolute bottom-8 right-3 z-10 h-9 w-9 sm:bottom-9 rounded-full bg-ink/70 backdrop-blur hover:bg-ink"
        />
        <AuthenticityBadge className="absolute bottom-0 left-1/2 z-[1] w-max -translate-x-1/2 bg-white px-2 py-1 sm:px-2.5" />
        {group ? (
          <span className="absolute right-2 top-2 z-10 whitespace-nowrap bg-[#e8cf8a] px-1.5 py-0.5 font-sans text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#141210] sm:right-3 sm:top-3 sm:px-2 sm:py-1 sm:text-[0.6rem]">⚡ Flash sale</span>
        ) : product.compareAtPrice && !sold && (
          <span className={cn("absolute right-2 top-2 z-10 whitespace-nowrap px-1.5 py-0.5 font-sans text-[0.55rem] font-bold uppercase tracking-[0.12em] sm:right-3 sm:top-3 sm:px-2 sm:py-1 sm:text-[0.6rem]", product.flashSale ? "bg-[#e8cf8a] text-[#141210]" : "bg-[#141210] text-[#e8cf8a]")}>
            {product.flashSale ? "⚡ Flash sale" : "Price drop"}
          </span>
        )}
      </div>
      <div className="mt-2.5 space-y-0.5 text-center sm:mt-4 sm:space-y-1">
        <p className="eyebrow truncate font-bold text-gold max-sm:text-[0.62rem] max-sm:tracking-[0.14em]">{product.brand}</p>
        <h3 className="line-clamp-2 min-h-[2.5em] font-serif text-[0.92rem] leading-tight text-cream sm:min-h-[2.6em] sm:text-[1.05rem] sm:leading-snug transition-colors group-hover:text-gold-light">
          {product.model}
        </h3>
        <p className="truncate font-sans text-[0.56rem] uppercase tracking-[0.06em] text-cream-dim sm:text-[0.68rem] sm:tracking-[0.14em]">{CONDITION_LABELS[product.condition]} condition</p>
        {group ? (
          <div className="font-sans sm:pt-1">
            <p className="text-[0.7rem] text-cream-dim sm:text-xs">Was <span className="line-through">{formatPHP(group.was)}</span></p>
            <p className="text-base font-bold leading-tight text-cream sm:text-lg">
              <span className="mr-1 align-middle text-[0.6rem] uppercase tracking-[0.14em] text-gold sm:text-[0.65rem]">Mine</span>
              {formatPHP(group.mine)}
            </p>
          </div>
        ) : (
          <p className="font-sans text-sm sm:pt-1 sm:tracking-wide">
            <span className={cn("font-bold", sold ? "text-cream-dim line-through" : "text-cream")}>{formatPHP(product.price)}</span>
            {product.compareAtPrice && !sold && (
              <span className="ml-1.5 text-[0.7rem] text-cream-dim line-through sm:ml-2 sm:text-xs">{formatPHP(product.compareAtPrice)}</span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}

/** Cream card for the marble "Curated Picks" row: rounded photo, dark tag, white heart, gold brand. */
export function MarbleCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const img = product.images[0];
  const sold = product.status === "sold";
  const group = !sold && product.groupSale ? product.groupSale : null;
  const tag = sold ? "Sold" : product.status === "reserved" ? "Reserved" : product.flashSale || group ? "⚡ Flash sale" : product.compareAtPrice ? "Price drop" : product.featured ? "Featured" : null;
  return (
    <Link href={productHref(product)} className="group block">
      <div className="relative aspect-[4/3.6] overflow-hidden rounded-[6px] bg-[#efe9df] shadow-[0_6px_18px_rgba(60,40,10,0.12)] ring-1 ring-[#d9c8a5]/60">
        {img && <CardSlideshow images={product.images} title={product.title} priority={priority} sold={sold} />}
        {tag && (
          <span className="absolute left-2.5 top-2.5 z-10 rounded-[3px] bg-[#2a1d12] px-2 py-1 font-sans text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#f3e2a9] sm:left-3 sm:top-3 sm:text-[0.6rem]">
            {tag}
          </span>
        )}
        <WishlistButton productId={product.id} className="absolute bottom-2.5 right-2.5 z-10 h-8 w-8 rounded-[4px] bg-white text-[#1c1a17] shadow-sm hover:bg-white sm:bottom-3 sm:right-3 sm:h-9 sm:w-9" />
      </div>
      <div className="mt-3 space-y-0.5 text-center sm:mt-4 sm:space-y-1">
        <p className="truncate font-sans text-[0.62rem] font-bold uppercase tracking-[0.2em] text-[#9a7a35] sm:text-[0.7rem]">{product.brand}</p>
        <h3 className="line-clamp-2 min-h-[2.5em] font-serif text-[0.92rem] leading-tight text-[#1c1a17] sm:min-h-0 sm:truncate sm:text-[1.05rem]">{product.model}</h3>
        <p className="truncate font-sans text-[0.56rem] uppercase tracking-[0.12em] text-[#a3824a] sm:text-[0.66rem]">{CONDITION_LABELS[product.condition]} condition</p>
        {group ? (
          <p className="font-sans text-sm font-bold text-[#1c1a17] sm:text-base"><span className="mr-1 text-[0.6rem] uppercase tracking-[0.14em] text-[#9a7a35]">Mine</span>{formatPHP(group.mine)}</p>
        ) : (
          <p className="font-sans text-sm sm:text-base">
            <span className={cn("font-bold", sold ? "text-[#8f8676] line-through" : "text-[#1c1a17]")}>{formatPHP(product.price)}</span>
            {product.compareAtPrice && !sold && <span className="ml-1.5 text-[0.72rem] text-[#8f8676] line-through sm:ml-2 sm:text-xs">{formatPHP(product.compareAtPrice)}</span>}
          </p>
        )}
      </div>
    </Link>
  );
}

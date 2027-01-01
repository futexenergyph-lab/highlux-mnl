import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuctionRepo } from "@/lib/auctions/repo";
import { auctionPhase } from "@/lib/auctions/types";
import { CreditCard, Truck, Wallet } from "lucide-react";
import { Breadcrumbs } from "@/components/shop/breadcrumbs";
import { ProductGallery } from "@/components/product/gallery";
import { AuthenticityBadge } from "@/components/product/authenticity-badge";
import { ProductActions, StickyBuyBar, type ActionProduct } from "@/components/product/product-actions";
import { AuthenticityBlock, ConditionMeter, Inclusions, SpecsTable } from "@/components/product/product-details";
import { ProductCard } from "@/components/product/product-card";
import { FlashCountdown } from "@/components/flash/flash-countdown";
import { flashWindows, groupSaleFor } from "@/lib/flash/pricing";
import { AuctionBanner, HideDuringAuction, ManualAuctionRedirect, ProductPrice } from "@/components/bidding/product-auction";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { ViewTracker } from "@/components/product/view-tracker";
import { CATEGORIES, categoryBySlug, productHref, productType } from "@/lib/catalog";
import { getBaseProduct, getProduct, getProductBrandless, getRelated } from "@/lib/data";
import { stripBrand } from "@/lib/brandless";
import { getCheckoutSettings } from "@/lib/checkout/settings";
import { site } from "@/lib/site";
import { CONDITION_LABELS, type CategorySlug } from "@/lib/types";
import { formatPHP } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { TrackViewContent } from "@/components/meta/pixel";


export type Params = { category: string; slug: string };

/** `regular`: the plain listing (regular price, no bidding/flash sale info) for sending to a customer. */
async function load(params: Params, regular = false) {
  if (!CATEGORIES.some((c) => c.slug === params.category)) return null;
  const p = await (regular ? getBaseProduct : getProduct)(params.category as CategorySlug, params.slug);
  if (p || regular) return p;
  const b = await getProductBrandless(params.category as CategorySlug, params.slug);
  return b ? { ...b, hideBrand: true } : null;
}

export async function productMetadata(params: Params, regular = false): Promise<Metadata> {
  const found = await load(params, regular);
  if (!found) return {};
  // Brand-free link (Facebook posts): the preview leaves out the brand and points at the same brand-free link.
  const hide = "hideBrand" in found && found.hideBrand;
  const p = hide ? { ...found, title: stripBrand(found.title, found.brand, found.brandSlug) } : found;
  // Group flash sale pieces never show the shop price: only was price and Mine/Steal.
  const g = p.status !== "sold" ? p.groupSale : null;
  const flash = p.status !== "sold" && (g || p.flashSale);
  const priceText = g ? `FLASH SALE — Was ${formatPHP(g.was)}, Mine ${formatPHP(g.mine)}${g.steal ? `, Steal ${formatPHP(g.steal)}` : ""}` : `${flash ? "FLASH SALE — " : ""}${formatPHP(p.price)}`;
  const description = `${p.status === "sold" ? "SOLD — " : ""}${p.title} in ${CONDITION_LABELS[p.condition]} condition. ${priceText}. 100% authentic, nationwide shipping from Manila.`;
  // Preview picture: its address carries a code of everything drawn on it (price, was price, flash sale, sold…),
  // so Facebook / Messenger fetch a new picture whenever that changes instead of showing a saved old one.
  const drawn = JSON.stringify([p.title, p.price, p.compareAtPrice, p.status, p.condition, p.images[0]?.url, p.brand, g, !!p.flashSale, regular]);
  let h = 5381;
  for (let i = 0; i < drawn.length; i++) h = ((h * 33) ^ drawn.charCodeAt(i)) >>> 0;
  const image = { url: `/api/og/${params.category}/${params.slug}?v=${h.toString(36)}${regular ? "&regular=1" : ""}`, width: 1200, height: 630, alt: p.title };
  return {
    title: p.title,
    description,
    alternates: { canonical: productHref(p) },
    ...(regular ? { robots: { index: false } } : {}),
    // No og:url on purpose: with it Facebook/Messenger reuse the old saved preview even for freshly copied links (?s=…).
    openGraph: { title: g ? `⚡ FLASH SALE · ${p.title} — Mine ${formatPHP(g.mine)}` : `${flash ? "⚡ FLASH SALE · " : ""}${p.title} — ${formatPHP(p.price)}`, description, type: "website", images: [image] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export async function ProductView({ params, regular = false }: { params: Params; regular?: boolean }) {
  const p = await load(params, regular);
  if (!p) notFound();
  // A piece held by a manual (off-website) live auction opens its auction page instead (not on the regular link).
  if (p.status === "reserved" && !regular) {
    const repo = await getAuctionRepo();
    const a = await repo.liveForProduct(p.id).catch(() => null);
    const event = a?.eventId && auctionPhase(a) !== "ended" ? await repo.getEvent(a.eventId).catch(() => null) : null;
    if (a && event?.kind === "manual") redirect(`/bidding/${a.id}`);
  }
  const cat = categoryBySlug(p.category)!;
  const sub = productType(cat, p.subCategory);
  const [related, checkout, windows] = await Promise.all([getRelated(p), getCheckoutSettings(), flashWindows()]);
  // In a group flash sale the piece is sold in the group: no Add to bag, even on the regular link.
  const inGroupSale = !!groupSaleFor(windows, p.id) && p.status !== "sold";
  const groupSale = regular ? null : groupSaleFor(windows, p.id);
  const groupLive = groupSale ? Date.parse(groupSale.startsAt) <= Date.now() : false;
  const layaway = checkout.layaway.enabled;
  const cardOnline = !checkout.disabledMethods.includes("card");

  const action: ActionProduct = {
    id: p.id,
    slug: p.slug,
    title: p.title,
    price: p.price,
    image: p.images[0]?.url ?? "",
    status: p.status,
    url: `${site.url}${productHref(p)}`,
  };

  const url = `${site.url}${productHref(p)}`;
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    sku: p.id,
    url,
    image: p.images.map((i) => (i.url.startsWith("/") ? `${site.url}${i.url}` : i.url)),
    description: p.description ?? `${p.title} in ${CONDITION_LABELS[p.condition]} condition. ${p.conditionNotes ?? ""}`.trim(),
    brand: { "@type": "Brand", name: p.brand },
    category: cat.tileTitle,
    ...(p.color ? { color: p.color } : {}),
    ...(p.specs.material ? { material: p.specs.material } : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "PHP",
      price: p.price.toFixed(2),
      itemCondition: p.condition === "brand_new" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
      availability: p.status === "available" ? "https://schema.org/InStock" : p.status === "sold" ? "https://schema.org/SoldOut" : "https://schema.org/LimitedAvailability",
      seller: { "@type": "Organization", name: site.name },
      shippingDetails: { "@type": "OfferShippingDetails", shippingDestination: { "@type": "DefinedRegion", addressCountry: "PH" } },
    },
  };
  const crumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: site.url },
      { "@type": "ListItem", position: 2, name: cat.tileTitle, item: `${site.url}/${cat.slug}` },
      { "@type": "ListItem", position: 3, name: p.title, item: url },
    ],
  };

  return (
    <>
      <JsonLd data={[productLd, crumbLd]} />
      <TrackViewContent productId={p.id} value={p.price} />
      <div className="container pb-8">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: cat.tileTitle, href: `/${cat.slug}` },
            ...(sub ? [{ label: sub.name, href: `/${cat.slug}?type=${encodeURIComponent(sub.slug)}` }] : []),
            { label: p.model },
          ]}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
          <ProductGallery images={p.images} videoUrl={p.videoUrl} title={p.title} sold={p.status === "sold"} />

          <div className="lg:pt-2">
            <div className="-mt-3 mb-3 flex justify-end lg:mt-0">
              <AuthenticityBadge size="md" />
            </div>
            <Link href={`/shop?brand=${p.brandSlug}`} className="eyebrow text-gold hover:text-gold-light">
              {p.brand}
            </Link>
            <h1 className="mt-2 font-serif text-3xl leading-tight text-cream sm:text-4xl">{p.title}</h1>

            {groupSale && p.status !== "sold" ? (
              <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
                <span className="text-xs uppercase tracking-wider text-cream-dim">Was price</span>
                <span className="font-sans text-2xl tracking-wide text-cream-dim line-through">{formatPHP(Math.max(p.compareAtPrice ?? 0, p.price))}</span>
              </p>
            ) : (
            <ProductPrice
              ignoreAuction={regular}
              productId={p.id}
              price={p.price}
              compareAtPrice={p.compareAtPrice ?? null}
              status={p.status}
              note={
                <>
                  {p.status === "available" && <p className="mt-2 text-xs text-cream-dim">Only one available{layaway && " · Layaway accepted"}</p>}
                  {p.status === "reserved" && !regular && <p className="mt-2 text-sm text-gold-light">This piece is currently on hold for another client.</p>}
                </>
              }
            />
            )}
            {p.status === "sold" && <p className="mt-2 text-sm text-cream-muted">This piece has found its new home. Message us and we&rsquo;ll help source a similar one.</p>}
            {p.flashSale && p.status !== "sold" && (
              <FlashCountdown to={p.flashSale.endsAt} label="Flash sale ends in" className="mt-3 inline-block bg-gold-gradient px-3 py-1.5 text-xs uppercase tracking-wider text-ink" />
            )}
            {groupSale && p.status !== "sold" && (
              <div className="mt-4 border border-gold/40 bg-gold/[0.06] p-4">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-gold">Group flash sale · {groupSale.title}</p>
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-sans text-cream">
                  <span><span className="text-xs uppercase tracking-wider text-cream-dim">Mine </span><span className="text-xl font-bold">{formatPHP(groupSale.salePrice)}</span></span>
                  {groupSale.stealPrice && <span><span className="text-xs uppercase tracking-wider text-cream-dim">Steal </span><span className="text-xl font-bold">{formatPHP(groupSale.stealPrice)}</span></span>}
                </p>
                <FlashCountdown to={groupLive ? groupSale.endsAt : groupSale.startsAt} label={groupLive ? "Ends in" : "Starts in"} className="mt-3 inline-block bg-gold-gradient px-3 py-1.5 text-xs uppercase tracking-wider text-ink" />
                {groupSale.groupLink && (
                  <a href={groupSale.groupLink} target="_blank" rel="noopener noreferrer" className="btn-gold mt-3 flex w-full justify-center px-4 py-2.5 text-[0.7rem]">Join group · comment Mine or Steal</a>
                )}
              </div>
            )}

            <div className="gold-divider my-6" />

            {p.status !== "sold" && !regular && <AuctionBanner productId={p.id} />}
            {p.status !== "sold" && !regular && <ManualAuctionRedirect productId={p.id} />}
            {/* Group flash sale pieces are sold in the group, not through the site. */}
            {inGroupSale || (regular && p.status !== "available") ? (
              regular && p.status !== "sold" && <p className="mt-2 text-sm text-cream-muted">Interested? Message us about this piece and we&rsquo;ll help you reserve it.</p>
            ) : (
            <HideDuringAuction productId={p.id}>
              <div id="buy-box">
              <ProductActions product={action} />
            </div>
            </HideDuringAuction>
            )}

            <ul className="mt-6 grid grid-cols-3 gap-2 text-center">
              {[
                { Icon: Truck, label: "Nationwide shipping" },
                { Icon: Wallet, label: "GCash · Maya · Bank" },
                { Icon: CreditCard, label: layaway ? "Card & Layaway" : cardOnline ? "Credit / Debit Card" : "Card at meet-up" },
              ].map(({ Icon, label }) => (
                <li key={label} className="flex flex-col items-center gap-1.5 border border-gold/10 px-2 py-3">
                  <Icon className="h-5 w-5 text-gold" strokeWidth={1} />
                  <span className="text-[0.65rem] uppercase tracking-wider text-cream-muted">{label}</span>
                </li>
              ))}
            </ul>

            <section className="mt-10">
              <h2 className="eyebrow mb-4 text-gold">Condition</h2>
              <ConditionMeter grade={p.condition} />
              {p.conditionNotes && (
                <p className="mt-4 border-l-2 border-gold/50 pl-4 text-sm italic leading-relaxed text-cream">{p.conditionNotes}</p>
              )}
            </section>

            <section className="mt-10">
              <h2 className="eyebrow mb-4 text-gold">Inclusions</h2>
              <Inclusions items={p.inclusions} />
            </section>

            <section className="mt-10">
              <AuthenticityBlock method={p.authenticityMethod} certificateUrl={p.authenticityCertificateUrl} />
            </section>

            <section className="mt-10">
              <h2 className="eyebrow mb-4 text-gold">Details</h2>
              <SpecsTable specs={{ ...p.specs, color: p.specs.color ?? p.color ?? undefined }} />
            </section>

            <section className="mt-10 space-y-2 text-sm text-cream-muted">
              <h2 className="eyebrow mb-3 text-gold">Shipping &amp; Payment</h2>
              <p>Same-day delivery within Metro Manila by rider; provincial orders ship within 1–2 business days. Insured and discreetly packed, or meet-up / store pickup by appointment.</p>
              <p>
                Pay via GCash, Maya{cardOnline ? ", credit/debit card" : ""} or bank transfer{cardOnline ? "" : " — credit cards accepted at meet-ups"}.{layaway && " Layaway available."}{" "}
                <Link href="/how-to-order" className="text-gold-light underline underline-offset-4">How to order</Link>
              </p>
            </section>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="container border-t border-gold/10 py-14">
          <h2 className="mb-8 text-center font-serif text-2xl text-cream sm:text-3xl">You May Also Like</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.id}>
                <ProductCard product={r} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="container">
        <RecentlyViewed excludeId={p.id} track={p.id} />
        <ViewTracker productId={p.id} />
      </div>

      {!(inGroupSale || (regular && p.status !== "available")) && (
        <HideDuringAuction productId={p.id}>
          <StickyBuyBar product={action} anchorId="buy-box" />
        </HideDuringAuction>
      )}
    </>
  );
}

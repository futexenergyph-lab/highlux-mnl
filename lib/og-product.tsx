/* eslint-disable @next/next/no-img-element -- next/og renders plain <img>, not next/image */
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getBaseProduct, getProduct, getProductBrandless } from "@/lib/data";
import { stripBrand } from "@/lib/brandless";
import { CREAM, GOLD, GOLD_LIGHT, INK, OG_SIZE, ogFonts, ogImageSrc } from "@/lib/og";
import { site } from "@/lib/site";
import { CONDITION_LABELS, type CategorySlug } from "@/lib/types";
import { formatPHP } from "@/lib/utils";

/** Share card: photo left, brand / title / price / condition right, in the site's gold-on-black style. */
/** `auction` swaps the price for the was price and adds the Item # line (manual live auctions). */
export async function renderProductCard(category: string, slug: string, auction?: { itemNumber: number | null; manual?: boolean; startingBid?: number }, regular = false) {
  const params = { category, slug };
  const exact = await (regular ? getBaseProduct : getProduct)(params.category as CategorySlug, params.slug);
  // Brand-free link (Facebook posts): same card without the brand.
  const hidden = !exact && !regular && !auction ? await getProductBrandless(params.category as CategorySlug, params.slug) : null;
  const p = hidden ? { ...hidden, brand: site.name, title: stripBrand(hidden.title, hidden.brand, hidden.brandSlug), model: stripBrand(hidden.model ?? hidden.title, hidden.brand, hidden.brandSlug) } : exact;
  const fonts = await ogFonts();
  const photo = await ogImageSrc(p?.images[0]?.url);
  const sold = p?.status === "sold";
  // Flash sales: a "FLASH SALE" tag; group sales show only the was price and the Mine price.
  const group = !auction && !sold && p?.groupSale ? p.groupSale : null;
  const flash = !auction && !sold && (group || p?.flashSale);
  const seal = `data:image/png;base64,${(await readFile(join(process.cwd(), "public/brand/authenticity-seal.png"))).toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: CREAM, fontFamily: "Montserrat" }}>
        <div style={{ width: 630, height: 630, display: "flex", position: "relative", background: "#1a1611" }}>
          {photo && <img src={photo} width={630} height={630} style={{ objectFit: "cover", opacity: sold ? 0.6 : 1 }} alt="" />}
          {sold && <div style={{ position: "absolute", top: 32, left: 32, background: CREAM, color: INK, padding: "10px 22px", fontSize: 26, letterSpacing: 6 }}>SOLD</div>}
          {flash && <div style={{ position: "absolute", top: 32, left: 32, background: GOLD_LIGHT, color: INK, padding: "10px 22px", fontSize: 28, letterSpacing: 6 }}>FLASH SALE</div>}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 56px 48px", borderLeft: `2px solid ${GOLD}` }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 22, letterSpacing: 6, color: GOLD, textTransform: "uppercase" }}>{p?.brand ?? site.name}</div>
            <div style={{ marginTop: 18, fontFamily: "Playfair", fontSize: p && p.title.length > 40 ? 46 : 54, lineHeight: 1.15, color: CREAM }}>{p?.model ?? "Pre-loved luxury"}</div>
            {p && <div style={{ marginTop: 18, fontSize: 22, color: "#c9bfa9" }}>{`${CONDITION_LABELS[p.condition]} condition · 100% authentic`}</div>}
            {auction && <div style={{ marginTop: 14, fontSize: 22, color: GOLD_LIGHT }}>{`${auction.manual === false ? "Live Auction" : "Manual Live Auction"}${auction.itemNumber != null ? ` | Item #${auction.itemNumber}` : ""}`}</div>}
            {/* Bidding previews drop this line so the big starting bid has room. */}
            {auction?.startingBid == null && (
              <div style={{ marginTop: 22, display: "flex", alignItems: "center" }}>
                <img src={seal} width={40} height={40} alt="" />
                <div style={{ marginLeft: 12, fontSize: 22, color: CREAM }}>Authenticity Guarantee</div>
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {p && auction && auction.startingBid != null && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 5, color: GOLD }}>STARTING BID</div>
                <div style={{ marginTop: 2, fontSize: 84, lineHeight: 1.05, color: GOLD_LIGHT }}>{formatPHP(auction.startingBid)}</div>
                <div style={{ marginTop: 10, display: "flex", alignItems: "baseline" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 3, color: "#e5484d" }}>WAS PRICE</div>
                  <div style={{ marginLeft: 12, fontSize: 30, fontWeight: 700, color: "#e5484d", textDecoration: "line-through" }}>{formatPHP(p.compareAtPrice ?? p.price)}</div>
                </div>
              </div>
            )}
            {p && auction && auction.startingBid == null && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 18, letterSpacing: 4, color: GOLD }}>WAS PRICE</div>
                <div style={{ marginTop: 6, fontSize: 50, color: CREAM }}>{formatPHP(p.compareAtPrice ?? p.price)}</div>
              </div>
            )}
            {p && group && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 18, letterSpacing: 4, color: GOLD }}>FLASH SALE</div>
                <div style={{ marginTop: 8, display: "flex", alignItems: "baseline" }}>
                  <div style={{ fontSize: 20, letterSpacing: 3, color: "#8f8676" }}>WAS</div>
                  <div style={{ marginLeft: 12, fontSize: 30, color: "#8f8676", textDecoration: "line-through" }}>{formatPHP(group.was)}</div>
                </div>
                <div style={{ marginTop: 4, display: "flex", alignItems: "baseline" }}>
                  <div style={{ fontSize: 22, letterSpacing: 3, color: GOLD_LIGHT }}>MINE</div>
                  <div style={{ marginLeft: 14, fontSize: 54, color: GOLD_LIGHT }}>{formatPHP(group.mine)}</div>
                </div>
              </div>
            )}
            {p && !auction && !group && flash && <div style={{ fontSize: 18, letterSpacing: 4, color: GOLD, marginBottom: 6 }}>FLASH SALE</div>}
            {p && !auction && !group && (
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <div style={{ fontSize: 50, color: sold ? "#8f8676" : GOLD_LIGHT, textDecoration: sold ? "line-through" : "none" }}>{formatPHP(p.price)}</div>
                {p.compareAtPrice && !sold && <div style={{ marginLeft: 18, fontSize: 26, color: "#8f8676", textDecoration: "line-through" }}>{formatPHP(p.compareAtPrice)}</div>}
              </div>
            )}
            <div style={{ marginTop: 28, height: 1, background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
            <div style={{ marginTop: 22, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontFamily: "Playfair", fontSize: 26, letterSpacing: 2, color: GOLD_LIGHT, whiteSpace: "nowrap" }}>{site.name}</div>
              <div style={{ marginLeft: 20, fontSize: 13, letterSpacing: 2, color: "#8f8676", whiteSpace: "nowrap" }}>NATIONWIDE SHIPPING</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts, headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}

/* eslint-disable @next/next/no-img-element -- next/og renders plain <img>, not next/image */
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { memoryMedia, originalPathFor, readPrivate } from "@/lib/media";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { site } from "@/lib/site";
import type { Product } from "@/lib/types";
import { formatPHP } from "@/lib/utils";
import { modelOnly } from "@/lib/brand-options";
import { stripBrand } from "@/lib/brandless";

const W = 1080;
const PHOTO = 1068;
const INFO = 396;
const PRICE = 456;
const H = PHOTO + INFO + PRICE;

let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 700; style: "normal" }[]> | undefined;
const bannerFonts = () =>
  (fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Montserrat-Medium.ttf")).then((data) => ({ name: "Montserrat", data, weight: 500 as const, style: "normal" as const })),
    readFile(join(process.cwd(), "assets/fonts/Montserrat-Bold.ttf")).then((data) => ({ name: "Montserrat", data, weight: 700 as const, style: "normal" as const })),
  ]));

/** The clean (unwatermarked) copy of a product photo we kept at upload, if there is one. */
export async function cleanPhoto(url: string | undefined): Promise<Buffer | null> {
  const key = url ? originalPathFor(url) : null;
  return key ? readPrivate("product-originals", key).catch(() => null) : null;
}

/** The first photo, clean (no watermark) when we kept an original; otherwise the stored watermarked one. */
async function firstPhoto(url: string | undefined): Promise<Buffer | null> {
  if (!url) return null;
  const clean = await cleanPhoto(url);
  if (clean) return clean;
  if (url.startsWith("/api/media/") && !isSupabaseConfigured()) {
    const f = memoryMedia().get(url.slice("/api/media/".length));
    return f ? Buffer.from(f.bytes) : null;
  }
  if (url.startsWith("/placeholders/")) return readFile(join(process.cwd(), "public", url)).catch(() => null);
  const res = await fetch(url.startsWith("/") ? `${site.url}${url}` : url, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  return res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

/** Most of a photo we're allowed to trim to fill the frame; beyond this it's shown whole on a blurred backdrop. */
const MAX_TRIM = 0.1;

/**
 * Fits the whole piece into a w×h frame, centred: trims at most 10% off the long side (so the bag is never cut),
 * and fills any space left at the sides/top with a soft blurred copy of the same photo.
 */
async function fitPhoto(raw: Buffer, w: number, h: number): Promise<Buffer> {
  const { data, info } = await sharp(raw).rotate().toBuffer({ resolveWithObject: true });
  const cover = Math.max(w / info.width, h / info.height);
  const contain = Math.min(w / info.width, h / info.height);
  const scale = Math.min(cover, contain / (1 - MAX_TRIM));
  const sw = Math.round(info.width * scale);
  const sh = Math.round(info.height * scale);
  const fw = Math.min(sw, w);
  const fh = Math.min(sh, h);
  const fg = await sharp(data)
    .resize(sw, sh)
    .extract({ left: Math.floor((sw - fw) / 2), top: Math.floor((sh - fh) / 2), width: fw, height: fh })
    .toBuffer();
  const base = fw === w && fh === h ? sharp(fg) : sharp(data).resize(w, h, { fit: "cover" }).blur(40).modulate({ brightness: 0.97 });
  return base
    .composite(fw === w && fh === h ? [] : [{ input: fg, left: Math.floor((w - fw) / 2), top: Math.floor((h - fh) / 2) }])
    .jpeg({ quality: 92 })
    .toBuffer();
}

/** 9:16 JPEG (1080×1920) for social posts: clean photo on top, brand + title on cream, WAS PRICE on a gold band. */
export async function renderWasPriceBanner(p: Product): Promise<Buffer> {
  const raw = await firstPhoto(p.images[0]?.url);
  const photo = raw
    ? `data:image/jpeg;base64,${(await fitPhoto(raw, W, PHOTO)).toString("base64")}`
    : null;
  const titleSize = p.title.length > 70 ? 42 : p.title.length > 45 ? 48 : 52;
  const price = formatPHP(p.compareAtPrice ?? p.price);
  const priceSize = Math.min(196, Math.floor(960 / (price.length * 0.66)));
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f3f1ec", fontFamily: "Montserrat" }}>
        <div style={{ width: W, height: PHOTO, display: "flex", background: "#e9e4da" }}>
          {photo && <img src={photo} width={W} height={PHOTO} alt="" />}
        </div>
        <div style={{ height: INFO, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 86px", background: "#f3f1ec" }}>
          <div style={{ fontSize: 48, fontWeight: 700, letterSpacing: 8, color: "#b3913f", textTransform: "uppercase" }}>{p.brand}</div>
          <div style={{ marginTop: 40, fontSize: titleSize, fontWeight: 500, lineHeight: 1.35, color: "#1c1a17" }}>{p.title}</div>
        </div>
        <div style={{ height: PRICE, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#dcc27f", color: "#2b1a0e" }}>
          <div style={{ fontSize: 58, fontWeight: 700, letterSpacing: 7 }}>WAS PRICE</div>
          <div style={{ marginTop: 6, fontSize: priceSize, fontWeight: 700, lineHeight: 1.1 }}>{price}</div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: await bannerFonts() },
  );
  return sharp(Buffer.from(await png.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}

const SQ = 1080;
const SQ_PHOTO = 922;
const SQ_STRIP = SQ - SQ_PHOTO;
const SQ_LEFT = 628;

/** "Louis Vuitton Idylle Speedy" → "Idylle Speedy" when the title starts with the brand (it's shown above). */
const withoutBrand = (title: string, brand: string) => {
  const t = title.trim();
  return brand && t.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? t.slice(brand.length).trim() : t;
};

/** Square JPEG (1080×1080) for social posts: clean photo, then brand / title / was price on cream and Sale Price on gold. */
export async function renderSalePriceBanner(p: Product): Promise<Buffer> {
  const raw = await firstPhoto(p.images[0]?.url);
  const photo = raw
    ? `data:image/jpeg;base64,${(await fitPhoto(raw, SQ, SQ_PHOTO)).toString("base64")}`
    : null;
  // No brand on this banner: just the model and the was price, larger to fill the space.
  const title = stripBrand(withoutBrand(p.title, p.brand), p.brand, p.brandSlug) || withoutBrand(p.title, p.brand);
  const titleSize = title.length > 56 ? 27 : title.length > 40 ? 31 : title.length > 28 ? 35 : title.length > 20 ? 39 : 44;
  const price = formatPHP(p.price);
  const priceSize = Math.min(76, Math.floor(400 / (price.length * 0.64)));
  const was = p.compareAtPrice && p.compareAtPrice > p.price ? formatPHP(p.compareAtPrice) : null;
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f3ede1", fontFamily: "Montserrat" }}>
        <div style={{ width: SQ, height: SQ_PHOTO, display: "flex", background: "#e9e4da" }}>
          {photo && <img src={photo} width={SQ} height={SQ_PHOTO} alt="" />}
        </div>
        <div style={{ height: SQ_STRIP, display: "flex" }}>
          <div style={{ width: SQ_LEFT, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 30px 0 46px", background: "#f3ede1" }}>
            <div style={{ display: "flex", fontSize: titleSize, fontWeight: 500, lineHeight: 1.18, color: "#1c1a17", maxHeight: Math.ceil(titleSize * 1.18 * 2) + 2, overflow: "hidden" }}>{title}</div>
            {was && <div style={{ marginTop: 10, fontSize: 28, fontWeight: 500, color: "#7a746b" }}>{`Was ${was}`}</div>}
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#dcc27f", color: "#2b1a0e" }}>
            <div style={{ fontSize: 36, fontWeight: 700 }}>Sale Price</div>
            <div style={{ marginTop: 2, fontSize: priceSize, fontWeight: 700, lineHeight: 1.1 }}>{price}</div>
          </div>
        </div>
      </div>
    ),
    { width: SQ, height: SQ, fonts: await bannerFonts() },
  );
  return sharp(Buffer.from(await png.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}

/** Square listing cover (1080×1080 JPEG): the first photo without watermark, whole piece centred. */
export async function renderCoverSquare(p: Product): Promise<{ jpg: Buffer; clean: boolean }> {
  const url = p.images[0]?.url;
  const clean = await cleanPhoto(url);
  const raw = clean ?? (await firstPhoto(url));
  if (!raw) throw new Error("NO_PHOTO");
  const jpg = await sharp(await fitPhoto(raw, SQ, SQ)).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  return { jpg, clean: !!clean };
}

/**
 * Facebook banner for a group flash sale piece (square 1080×1080 JPEG): photo without watermark,
 * the item name WITHOUT the brand, and the Mine and Steal prices. Reports if only a watermarked photo existed.
 */
export async function renderMineStealBanner(p: Product, mine: number, steal: number | null): Promise<{ jpg: Buffer; clean: boolean }> {
  const url = p.images[0]?.url;
  const clean = await cleanPhoto(url);
  const raw = clean ?? (await firstPhoto(url));
  const photo = raw ? `data:image/jpeg;base64,${(await fitPhoto(raw, SQ, SQ_PHOTO)).toString("base64")}` : null;
  const name = modelOnly(p.title, p.brand);
  const nameSize = name.length > 48 ? 26 : name.length > 32 ? 30 : 34;
  const mineText = formatPHP(mine);
  const mineSize = Math.min(64, Math.floor(330 / (mineText.length * 0.64)));
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f3ede1", fontFamily: "Montserrat" }}>
        <div style={{ width: SQ, height: SQ_PHOTO, display: "flex", background: "#e9e4da" }}>
          {photo && <img src={photo} width={SQ} height={SQ_PHOTO} alt="" />}
        </div>
        <div style={{ height: SQ_STRIP, display: "flex" }}>
          <div style={{ width: 560, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 30px 0 46px", background: "#f3ede1" }}>
            <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 6, color: "#b3913f" }}>FLASH SALE</div>
            <div style={{ marginTop: 8, fontSize: nameSize, fontWeight: 500, lineHeight: 1.2, color: "#1c1a17", display: "flex", maxHeight: 92, overflow: "hidden" }}>{name}</div>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 34px", background: "#dcc27f", color: "#2b1a0e" }}>
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 3, width: 118 }}>MINE</div>
              <div style={{ fontSize: mineSize, fontWeight: 700, lineHeight: 1.05 }}>{mineText}</div>
            </div>
            {steal && (
              <div style={{ marginTop: 6, display: "flex", alignItems: "baseline" }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 3, width: 118 }}>STEAL</div>
                <div style={{ fontSize: Math.round(mineSize * 0.62), fontWeight: 700 }}>{formatPHP(steal)}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    { width: SQ, height: SQ, fonts: await bannerFonts() },
  );
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  return { jpg, clean: !!clean };
}

// Ribbon at 72% of the width, centred at the bottom, so it doesn't cover the piece.
const K = 0.72;
const RIBBON_W = Math.round(SQ * K);
const RIBBON_H = Math.round(360 * K);
const RIBBON_LEFT = Math.round((SQ - RIBBON_W) / 2);
const RIBBON_TOP = SQ - RIBBON_H - 8;
const k = (n: number) => Math.round(n * K);
let ribbon: Promise<string> | undefined;
let priceSerif: Promise<Buffer> | undefined;

// The photo is shown a bit smaller at the top so the piece ends above the ribbon (whose top is at y≈830);
// the side and bottom strips behind it are a soft blurred copy of the same photo.
const LIFTED = 930;
async function liftedPhoto(raw: Buffer): Promise<Buffer> {
  const fg = await fitPhoto(raw, LIFTED, LIFTED);
  return sharp(raw)
    .rotate()
    .resize(SQ, SQ, { fit: "cover" })
    .blur(40)
    .modulate({ brightness: 0.97 })
    .composite([{ input: fg, left: Math.round((SQ - LIFTED) / 2), top: 0 }])
    .jpeg({ quality: 92 })
    .toBuffer();
}

/**
 * "Banner (Facebook Ads)": square 1080×1080 JPEG — the cover photo full size (no watermark when a clean copy exists)
 * with the HL gold-and-red ribbon at the bottom: Was Price (struck in red) on the left, Sale Price on the right.
 */
export async function renderFacebookAdBanner(p: Product, sale: number, was: number | null): Promise<{ jpg: Buffer; clean: boolean }> {
  const url = p.images[0]?.url;
  const clean = await cleanPhoto(url);
  const raw = clean ?? (await firstPhoto(url));
  const photo = raw ? `data:image/jpeg;base64,${(await liftedPhoto(raw)).toString("base64")}` : null;
  const band = await (ribbon ??= readFile(join(process.cwd(), "assets/banner/fb-ads-ribbon.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`));
  const serif = await (priceSerif ??= readFile(join(process.cwd(), "assets/fonts/LiberationSerif-BoldItalic.ttf")));
  const saleText = formatPHP(sale);
  const wasText = was && was > sale ? formatPHP(was) : null;
  const size = (t: string) => Math.min(k(92), Math.floor(k(400) / (t.length * 0.5)));
  // Price spaces on the ribbon (measured on the artwork): left half centred at x≈310, right at x≈790, y≈205–275.
  const priceRow = { position: "absolute" as const, top: RIBBON_TOP + k(192), height: k(92), display: "flex", alignItems: "center", justifyContent: "center" };
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#e9e4da" }}>
        {photo && <img src={photo} width={SQ} height={SQ} alt="" style={{ position: "absolute", top: 0, left: 0 }} />}
        <img src={band} width={RIBBON_W} height={RIBBON_H} alt="" style={{ position: "absolute", top: RIBBON_TOP, left: RIBBON_LEFT }} />
        {wasText && (
          <div style={{ ...priceRow, left: RIBBON_LEFT + k(110), width: k(400) }}>
            <div style={{ display: "flex", position: "relative", fontFamily: "PriceSerif", fontWeight: 700, fontSize: size(wasText), color: "#fbf3e2", textShadow: "0 2px 4px rgba(0,0,0,0.55)" }}>
              {wasText}
              <div style={{ position: "absolute", left: -6, right: -6, top: "54%", height: 5, background: "#e0202b", transform: "rotate(-5deg)", boxShadow: "0 1px 3px rgba(0,0,0,0.4)" }} />
            </div>
          </div>
        )}
        <div style={{ ...priceRow, left: RIBBON_LEFT + k(580), width: k(420) }}>
          <div style={{ display: "flex", fontFamily: "PriceSerif", fontWeight: 700, fontSize: size(saleText), color: "#c8101c", textShadow: "0 2px 3px rgba(80,0,0,0.35)" }}>{saleText}</div>
        </div>
      </div>
    ),
    { width: SQ, height: SQ, fonts: [...(await bannerFonts()), { name: "PriceSerif", data: serif, weight: 700, style: "normal" }] },
  );
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  return { jpg, clean: !!clean };
}

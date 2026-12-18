import { memoryMedia, originalPathFor, readPrivate } from "@/lib/media";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// No request may run longer than this (a stuck request would otherwise be billed for minutes).
export const maxDuration = 60;

export const runtime = "nodejs";

const CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

/**
 * Public: the copy of a product photo without the watermark (shown on the site), falling back to the
 * watermarked photo when no clean copy was kept. Pages put the watermarked photo invisibly on top,
 * so a long-press / right-click "save" still gets the logo.
 */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("u") ?? "";
  const origin = new URL(req.url).origin;
  let target: URL;
  try {
    target = new URL(raw, origin);
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : null;
  const allowed =
    (target.origin === origin && target.pathname.startsWith("/api/media/product-media/")) ||
    (supabase && target.host === supabase && target.pathname.startsWith("/storage/v1/object/public/product-media/"));
  if (!allowed) return new Response("Not allowed", { status: 400 });

  const key = originalPathFor(raw);
  const clean = key ? await readPrivate("product-originals", key).catch(() => null) : null;
  if (clean) return new Response(new Uint8Array(clean), { headers: { "content-type": "image/jpeg", "cache-control": CACHE } });

  if (target.origin === origin && !isSupabaseConfigured()) {
    const f = memoryMedia().get(target.pathname.slice("/api/media/".length));
    return f ? new Response(f.bytes, { headers: { "content-type": f.type, "cache-control": CACHE } }) : new Response("Not found", { status: 404 });
  }
  const res = await fetch(target, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res?.ok || !res.body) return new Response("Not found", { status: 404 });
  return new Response(res.body, { headers: { "content-type": res.headers.get("content-type") ?? "image/jpeg", "cache-control": CACHE } });
}

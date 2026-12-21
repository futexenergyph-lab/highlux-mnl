import { NextResponse } from "next/server";
import { expireHolds } from "@/lib/orders/service";
import { settleDueAuctions } from "@/lib/auctions/service";
import { trimSoldPhotos } from "@/lib/admin/photo-cleanup";

// No request may run longer than this (a stuck request would otherwise be billed for minutes).
export const maxDuration = 60;

/** Sweeps lapsed holds/unpaid orders. Called by Vercel Cron with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const released = await expireHolds();
  const auctionsSettled = await settleDueAuctions().catch(() => false);
  // Sold over a week ago: keep the cover photo only, to save storage.
  const photosTrimmed = await trimSoldPhotos().catch((e) => ({ error: String(e?.message ?? e) }));
  return NextResponse.json({ released, auctionsSettled, photosTrimmed });
}

import { loadPublicAuction } from "@/lib/auctions/public";
import { renderProductCard } from "@/lib/og-product";
import { getAuctionRepo } from "@/lib/auctions/repo";
import { lotNumber } from "@/lib/auctions/types";

// No request may run longer than this (a stuck request would otherwise be billed for minutes).
export const maxDuration = 60;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Share card for an auction page: the piece's photo, its Item #, a big starting bid and the was price. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const r = await loadPublicAuction(params.id, null).catch(() => null);
  if (!r?.product) return new Response("Not found", { status: 404 });
  // Bidding links show the starting bid and was price (never the selling price or bids).
  const itemNumber = r.manual ? r.manual.itemNumber : r.auction.eventId ? lotNumber(await (await getAuctionRepo()).list(), r.auction) : null;
  return renderProductCard(r.product.category, r.product.slug, { itemNumber, manual: !!r.manual, startingBid: r.auction.startingBid });
}

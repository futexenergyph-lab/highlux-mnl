/** A flash sale: a titled window (start → end) in which chosen pieces sell at a lower price. */
export type FlashKind = "website" | "group" | "range";
export const FLASH_KIND_LABEL: Record<FlashKind, string> = { website: "Website flash sale", group: "Group flash sale", range: "Price range flash sale" };
export const FLASH_KIND_SHORT: Record<FlashKind, string> = { website: "Website", group: "Group", range: "Price range" };

/** "₱20,000 below" — the name of a price range category. */
export const tierLabel = (cap: number) => `₱${cap.toLocaleString("en-PH", { maximumFractionDigits: 0 })} below`;

export interface FlashEvent {
  id: string;
  title: string;
  /** "website": sale price shown and charged on the site. "group": sold in the group chat with Mine/Steal prices. */
  kind: FlashKind;
  /** Group flash sales: link to join the group (Viber, Messenger…), shown as "Join group". */
  groupLink: string | null;
  /** Price range flash sales: the category amounts, lowest first (e.g. [20000, 30000] → "₱20,000 below", "₱30,000 below"). */
  tiers: number[];
  /** Set when deleted: the event sits in the Deleted tab (no sale prices) until restored or deleted for good. */
  deletedAt: string | null;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

/** One piece in a flash sale and its sale price (the regular price comes back when the sale ends). */
export interface FlashItem {
  id: string;
  eventId: string;
  productId: string;
  /** Website: the sale price. Group: the "Mine" price. */
  salePrice: number;
  /** Group flash sales only: the "Steal" price. */
  stealPrice: number | null;
  /** Price range flash sales: the category the piece is in (its amount, e.g. 20000). */
  tierCap: number | null;
  /** Arranged order inside the sale (drag handle); null = not arranged, falls after by date added. Item # follows it. */
  position?: number | null;
  createdAt: string;
}

export type FlashPhase = "scheduled" | "live" | "ended";

export const FLASH_LABEL: Record<FlashPhase, string> = { scheduled: "Upcoming", live: "Live", ended: "Ended" };
export const FLASH_TONE = { scheduled: "gold", live: "green", ended: "muted" } as const;

/** Arranged pieces first (by position), then the rest in the order they were added. */
export const compareFlashItems = (a: Pick<FlashItem, "position" | "createdAt">, b: Pick<FlashItem, "position" | "createdAt">) =>
  (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || a.createdAt.localeCompare(b.createdAt);

export function flashPhase(e: Pick<FlashEvent, "startsAt" | "endsAt">, now = Date.now()): FlashPhase {
  if (now < Date.parse(e.startsAt)) return "scheduled";
  if (now >= Date.parse(e.endsAt)) return "ended";
  return "live";
}

/** A piece's sale window, used to swap in the sale price while it's running. */
export interface FlashWindow {
  productId: string;
  salePrice: number;
  stealPrice: number | null;
  kind: FlashKind;
  groupLink: string | null;
  title: string;
  eventId: string;
  startsAt: string;
  endsAt: string;
}

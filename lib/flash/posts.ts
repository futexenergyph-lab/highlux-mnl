import { tierLabel } from "./types";

/** Share posts for price range flash sales. {ORIGIN} is replaced with the site address in the browser. */

const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

export interface PostEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
}

export interface PostPiece {
  itemNo: number;
  title: string;
  condition: string;
  path: string;
  sale: number;
  was: number;
  tierCap: number | null;
}

const savings = (p: PostPiece) => (p.was > p.sale ? { amount: p.was - p.sale, pct: Math.round((1 - p.sale / p.was) * 100) } : null);

/** One piece: big savings, link, schedule, urgency. */
export function rangeItemPost(e: PostEvent, p: PostPiece) {
  const s = savings(p);
  return [
    `🔥 ${e.title.toUpperCase()} 🔥`,
    ...(p.tierCap ? [`💰 ${tierLabel(p.tierCap).toUpperCase()} DEALS`] : []),
    "",
    `🏷 Item #${p.itemNo}`,
    `👜 ${p.title}`,
    `✨ ${p.condition} condition · 💯 Authentic`,
    "",
    ...(s ? [`❌ Was: ${peso(p.was)}`] : []),
    `✅ SALE PRICE: ${peso(p.sale)}`,
    ...(s ? [`🎉 You save ${peso(s.amount)} (${s.pct}% OFF)!`] : []),
    "",
    "📸 See the actual photos & full details here:",
    `🔗 {ORIGIN}${p.path}`,
    "",
    "⏰ Limited time only!",
    `🟢 Starts: ${when(e.startsAt)}`,
    `🔴 Ends: ${when(e.endsAt)}`,
    "",
    "⚡ Only ONE piece available — first to pay gets it!",
    "🛒 Check out on our website or message us to reserve.",
    "🚚 Same-day delivery once payment is received.",
  ].join("\n");
}

/** The whole sale: every unsold piece grouped by price range, each with its price and link. */
export function rangeEventPost(e: PostEvent, tiers: number[], pieces: PostPiece[]) {
  const groups = [
    ...tiers.map((cap) => ({ label: tierLabel(cap), list: pieces.filter((p) => p.tierCap === cap) })),
    { label: "More deals", list: pieces.filter((p) => p.tierCap == null || !tiers.includes(p.tierCap)) },
  ].filter((g) => g.list.length);
  const lines = [
    `‼️ ${e.title.toUpperCase()} ‼️`,
    "💸 PRICE RANGE SALE — authentic luxury at prices you'll love! 👜✨",
    "",
    `🟢 Starts: ${when(e.startsAt)}`,
    `🔴 Ends: ${when(e.endsAt)}`,
  ];
  for (const g of groups) {
    lines.push("", `💰 ${g.label.toUpperCase()}`, "");
    for (const p of g.list) {
      const s = savings(p);
      lines.push(`🏷 #${p.itemNo} ${p.title}`, `   ✅ ${peso(p.sale)}${s ? `  ❌ ${peso(p.was)} (${s.pct}% OFF)` : ""}`, `   🔗 {ORIGIN}${p.path}`, "");
    }
    lines.pop();
  }
  lines.push(
    "",
    `🛍️ See all the deals in one place: {ORIGIN}/flash-sale?event=${e.id}`,
    "",
    "⚡ One piece each — first to pay gets it!",
    "🛒 Check out on our website or message us to reserve.",
    "🚚 Same-day delivery once payment is received.",
  );
  return lines.join("\n");
}

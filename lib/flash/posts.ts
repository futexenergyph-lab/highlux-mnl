import { tierLabel } from "./types";
import { boldText } from "@/lib/client/fancy-text";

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

/** One piece: a few key emoji and bold key words (Unicode bold, stays bold when pasted into Facebook). */
export function rangeItemPost(e: PostEvent, p: PostPiece) {
  const s = savings(p);
  const b = boldText;
  return [
    `🔥 ${b(e.title.toUpperCase())} 🔥`,
    ...(p.tierCap ? [b(`${tierLabel(p.tierCap).toUpperCase()} DEALS`)] : []),
    "",
    `🏷 ${b(`Item #${p.itemNo}`)}`,
    b(p.title),
    `${p.condition} condition · 💯 Authentic`,
    "",
    ...(s ? [`❌ Was: ${peso(p.was)}`] : []),
    `✅ ${b("SALE PRICE:")} ${b(peso(p.sale))}${s ? ` ${b(`(${s.pct}% OFF)`)}` : ""}`,
    "",
    "📸 Actual photos & full details:",
    `{ORIGIN}${p.path}`,
    "",
    `⏰ ${b("Starts:")} ${when(e.startsAt)}`,
    `⏰ ${b("Ends:")} ${when(e.endsAt)}`,
    "",
    `Only ${b("ONE")} piece available — ${b("first to pay gets it!")}`,
    "Check out on our website or message us to reserve.",
    `🚚 ${b("Same-day delivery")} once payment is received.`,
  ].join("\n");
}

/** The whole sale: every unsold piece grouped by price range, each with its price and link. */
export function rangeEventPost(e: PostEvent, tiers: number[], pieces: PostPiece[]) {
  const groups = [
    ...tiers.map((cap) => ({ label: tierLabel(cap), list: pieces.filter((p) => p.tierCap === cap) })),
    { label: "More deals", list: pieces.filter((p) => p.tierCap == null || !tiers.includes(p.tierCap)) },
  ].filter((g) => g.list.length);
  const lines = [
    e.title.toUpperCase(),
    "Price range sale — authentic pre-loved luxury",
    "",
    `Starts: ${when(e.startsAt)}`,
    `Ends: ${when(e.endsAt)}`,
  ];
  for (const g of groups) {
    lines.push("", g.label.toUpperCase(), "");
    for (const p of g.list) {
      const s = savings(p);
      lines.push(`#${p.itemNo} ${p.title}`, `✅ ${peso(p.sale)}${s ? `  ❌ ${peso(p.was)} (${s.pct}% OFF)` : ""}`, `{ORIGIN}${p.path}`, "");
    }
    lines.pop();
  }
  lines.push(
    "",
    `All deals in one place: {ORIGIN}/flash-sale?event=${e.id}`,
    "",
    "One piece each — first to pay gets it.",
    "Check out on our website or message us to reserve.",
    "Same-day delivery once payment is received.",
  );
  return lines.join("\n");
}

/** The post shared to the group chat for one piece. {LINK} is filled in by the browser. */
export function flashItemPost(e: { title: string; startsAt: string; endsAt: string; kind: string }, itemNo: number, title: string, mine: number, steal: number | null, tierCap: number | null = null) {
  const group = e.kind === "group";
  return [
    e.title,
    "",
    `🏷 Item #: ${itemNo}`,
    ...(tierCap ? [`💰 ${tierLabel(tierCap)}`] : []),
    title,
    "",
    "Click the link below to view the actual photos and complete description of the item.",
    "",
    "🔗 Listing Link: {LINK}",
    "",
    "‼️FLASH SALE‼️",
    "",
    ...(group ? [`🔴 Mine: ${peso(mine)}`, `🔵 Steal: ${steal ? peso(steal) : ""}`, "", "📌 Commenting steal price means sold!"] : [`🔴 Flash Sale Price: ${peso(mine)}`]),
    "",
    "🗓️ Flash Sale Schedule",
    "",
    `🟢 Starts: ${when(e.startsAt)}`,
    `🔴 Ends: ${when(e.endsAt)}`,
    "",
    "📢 IMPORTANT REMINDER",
    "",
    "Once we received the payment, we can deliver the item same day.",
  ].join("\n");
}

import { formatPHP } from "@/lib/utils";

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

/** The post shared to the group chat for one item. {LINK} and {GUIDELINES} are filled in by the browser. */
export function biddingItemPost(eventTitle: string, itemNo: number | null, title: string, startingBid: number, increment: number, startsAt: string, endsAt: string) {
  return [
    `Highlux ${eventTitle}`,
    "",
    `🏷 Item #: ${itemNo ?? ""}`,
    title,
    "",
    "Click the link below to view the actual photos and complete description of the item.",
    "",
    "🔗 Listing Link: {LINK}",
    "",
    "💰 BIDDING INFORMATION",
    "",
    `🔴 Starting Bid: ${formatPHP(startingBid)}`,
    "",
    `🔵 Minimum Bid Increment: ${formatPHP(increment)}`,
    "",
    "📌 You may increase your bid by more than the required increment, but not less.",
    "",
    "🗓️ BIDDING SCHEDULE",
    "",
    `🟢 Starts: ${when(startsAt)}`,
    `🔴 Ends: ${when(endsAt)}`,
    "",
    "📢 IMPORTANT REMINDER",
    "",
    "Please read the Manual Bidding Guidelines before placing your bid to understand the bidding rules and avoid any issues.",
    "",
    "📖 Bidding Guidelines: {GUIDELINES}",
    "",
    "Good luck, and happy bidding! 🍀",
  ].join("\n");
}

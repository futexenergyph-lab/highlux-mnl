import { assertStaff } from "@/lib/admin/auth";
import { getAdminRepo } from "@/lib/admin/repo";
import { withListingCapital } from "@/lib/admin/service";
import { purchaseRows, purchasesCsv } from "@/lib/admin/purchases";

// No request may run longer than this (a stuck request would otherwise be billed for minutes).
export const maxDuration = 60;

export const dynamic = "force-dynamic";

/** Spreadsheet (CSV) of the purchase records, honouring the page's filters. */
export async function GET(req: Request) {
  let owner = false;
  try {
    owner = (await assertStaff()).owner;
  } catch {
    return new Response("Forbidden", { status: 403 });
  }
  const sp = new URL(req.url).searchParams;
  const all = await (await getAdminRepo()).listOrders();
  // Capital / net profit columns: owners only.
  const orders = owner ? await withListingCapital(all) : all.map((o) => ({ ...o, capital: null }));
  const rows = purchaseRows(orders, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, q: sp.get("q") ?? undefined });
  const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  return new Response(purchasesCsv(rows, owner), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="highlux-purchase-records-${stamp}.csv"`, "cache-control": "no-store" },
  });
}

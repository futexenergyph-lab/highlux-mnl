import { requireStaff } from "@/lib/admin/auth";
import { flashWindows, liveSales, withFlashPrice } from "@/lib/flash/pricing";
import { getAdminRepo } from "@/lib/admin/repo";
import { PageHeader } from "@/components/admin/ui";
import { ManualPurchaseForm } from "./manual-form";

export const metadata = { title: "Manual purchase" };
export const dynamic = "force-dynamic";

export default async function ManualPurchasePage({ searchParams }: { searchParams: { product?: string; amount?: string } }) {
  const staff = await requireStaff("/admin/purchases/new");
  const repo = await getAdminRepo();
  const [products, costs, windows] = await Promise.all([repo.listProducts(), repo.productCosts(), flashWindows(true)]);
  // Pieces in a running website / price range flash sale are listed at their flash price.
  const live = liveSales(windows);
  const items = products
    // Reserved pieces too (e.g. held for a buyer who then paid): saving frees the hold and records the sale.
    .filter((p) => p.status === "available" || p.status === "reserved")
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((p) => ({ id: p.id, label: p.title, price: withFlashPrice(p, live).price, image: p.images[0]?.url ?? null, capital: staff.owner ? costs.get(p.id) ?? null : null }));
  return (
    <>
      <PageHeader title="Manual purchase" description="Record a sale made outside the website — meet-up, walk-in or chat." />
      <ManualPurchaseForm showCapital={staff.owner} items={items} preselect={searchParams.product} presetAmount={searchParams.amount && /^\d+(\.\d+)?$/.test(searchParams.amount) ? searchParams.amount : undefined} />
    </>
  );
}

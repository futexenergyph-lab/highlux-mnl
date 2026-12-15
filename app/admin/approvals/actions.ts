"use server";
import { revalidatePath } from "next/cache";
import { assertOwner } from "@/lib/admin/auth";
import { decide, getRequest } from "@/lib/admin/approvals";
import { AdminError, getAdminRepo } from "@/lib/admin/repo";
import { refreshStorefront } from "@/lib/admin/service";
import { logProductEvent } from "@/lib/product-history";
import { formatPHP } from "@/lib/utils";

/** Owner: approve or reject an admin's price change / listing delete. */
export async function decideRequestAction(id: string, approve: boolean): Promise<{ ok?: true; error?: string }> {
  let owner;
  try {
    owner = await assertOwner();
  } catch {
    return { error: "Only the owner can approve or reject." };
  }
  const req = await getRequest(id);
  if (!req || req.status !== "pending") return { error: "This request was already handled." };
  const by = owner.fullName ?? owner.email;
  if (approve) {
    const repo = await getAdminRepo();
    const p = await repo.getProduct(req.productId);
    if (!p) {
      await decide(id, "rejected", by);
      revalidatePath("/admin", "layout");
      return { error: "This listing no longer exists, so the request was closed." };
    }
    try {
      if (req.kind === "price" && req.price != null) {
        if (req.compareAtPrice != null && req.compareAtPrice <= req.price) return { error: "The “Was” price must be higher than the price — reject this and ask for a new change." };
        await repo.setPrices(p.id, req.price, req.compareAtPrice);
        await logProductEvent(p.id, `Price ${formatPHP(p.price)} → ${formatPHP(req.price)} (requested by ${req.requestedBy}, approved by ${by})`);
        const after = await repo.getProduct(p.id);
        refreshStorefront(after ? [after] : [p]);
      } else if (req.kind === "delete") {
        await repo.deleteProduct(p.id);
        refreshStorefront([p]);
      }
    } catch (e) {
      return { error: e instanceof AdminError ? e.message : "Couldn't apply the change — try again." };
    }
  }
  if (!(await decide(id, approve ? "approved" : "rejected", by))) return { error: "This request was already handled." };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

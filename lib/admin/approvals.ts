import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/** A price change or listing delete by a non-owner admin, waiting for an owner to approve or reject it. */
export interface ChangeRequest {
  id: string;
  productId: string;
  kind: "price" | "delete";
  /** For "price": the new price and was price. */
  price: number | null;
  compareAtPrice: number | null;
  /** Snapshot shown to the owner even if the listing changes or is gone. */
  productTitle: string;
  oldPrice: number | null;
  oldCompareAtPrice: number | null;
  requestedBy: string;
  status: "pending" | "approved" | "rejected";
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
}

type NewRequest = Pick<ChangeRequest, "productId" | "kind" | "price" | "compareAtPrice" | "productTitle" | "oldPrice" | "oldCompareAtPrice" | "requestedBy">;

const g = globalThis as unknown as { __highluxChangeRequests?: ChangeRequest[] };
const mem = () => (g.__highluxChangeRequests ??= []);

type Row = { id: string; product_id: string; kind: "price" | "delete"; price: number | null; compare_at_price: number | null; product_title: string; old_price: number | null; old_compare_at_price: number | null; requested_by: string; status: ChangeRequest["status"]; decided_by: string | null; created_at: string; decided_at: string | null };
const fromRow = (r: Row): ChangeRequest => ({
  id: r.id,
  productId: r.product_id,
  kind: r.kind,
  price: r.price == null ? null : Number(r.price),
  compareAtPrice: r.compare_at_price == null ? null : Number(r.compare_at_price),
  productTitle: r.product_title,
  oldPrice: r.old_price == null ? null : Number(r.old_price),
  oldCompareAtPrice: r.old_compare_at_price == null ? null : Number(r.old_compare_at_price),
  requestedBy: r.requested_by,
  status: r.status,
  decidedBy: r.decided_by,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
});

export class ApprovalSetupError extends Error {}

/** Files a request; a newer pending request of the same kind for the same piece replaces the older one. */
export async function createRequest(req: NewRequest): Promise<void> {
  if (!isSupabaseConfigured()) {
    g.__highluxChangeRequests = mem().filter((r) => !(r.status === "pending" && r.productId === req.productId && r.kind === req.kind));
    g.__highluxChangeRequests.unshift({ ...req, id: crypto.randomUUID(), status: "pending", decidedBy: null, createdAt: new Date().toISOString(), decidedAt: null });
    return;
  }
  const db = createAdminClient();
  await db.from("product_change_requests").delete().eq("product_id", req.productId).eq("kind", req.kind).eq("status", "pending");
  const { error } = await db.from("product_change_requests").insert({
    product_id: req.productId,
    kind: req.kind,
    price: req.price,
    compare_at_price: req.compareAtPrice,
    product_title: req.productTitle,
    old_price: req.oldPrice,
    old_compare_at_price: req.oldCompareAtPrice,
    requested_by: req.requestedBy,
  });
  if (error) throw new ApprovalSetupError(error.message);
}

export async function listRequests(): Promise<ChangeRequest[]> {
  if (!isSupabaseConfigured()) return mem();
  const { data, error } = await createAdminClient().from("product_change_requests").select("*").order("created_at", { ascending: false }).limit(200);
  return error ? [] : (data as Row[]).map(fromRow);
}

export async function pendingCount(): Promise<number> {
  if (!isSupabaseConfigured()) return mem().filter((r) => r.status === "pending").length;
  const { count, error } = await createAdminClient().from("product_change_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  return error ? 0 : count ?? 0;
}

export async function getRequest(id: string): Promise<ChangeRequest | null> {
  if (!isSupabaseConfigured()) return mem().find((r) => r.id === id) ?? null;
  const { data } = await createAdminClient().from("product_change_requests").select("*").eq("id", id).maybeSingle();
  return data ? fromRow(data as Row) : null;
}

/** Marks a pending request decided; false if it was already decided (e.g. by the other owner). */
export async function decide(id: string, status: "approved" | "rejected", by: string): Promise<boolean> {
  const at = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const r = mem().find((x) => x.id === id && x.status === "pending");
    if (!r) return false;
    Object.assign(r, { status, decidedBy: by, decidedAt: at });
    return true;
  }
  const { data } = await createAdminClient().from("product_change_requests").update({ status, decided_by: by, decided_at: at }).eq("id", id).eq("status", "pending").select("id");
  return !!data?.length;
}

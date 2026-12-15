import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { OrderDetail, OrderStatus } from "@/lib/orders/types";
import type { PaymentMethod } from "@/lib/checkout/pricing";
import type { Product, ProductStatus } from "@/lib/types";
import type { Consignment, ConsignmentInput, ConsignmentStatus, CustomerRow, ProductInput, SalesData } from "./types";

export interface PurchasePatch {
  fullName?: string;
  phone?: string;
  address?: string | null;
  notes?: string | null;
  capital?: number | null;
  payment?: { method: PaymentMethod; amount: number; proofPath?: string | null };
}

export class AdminError extends Error {
  constructor(public code: "SLUG_TAKEN" | "HAS_ORDERS" | "NOT_FOUND" | "NOT_ALLOWED", message?: string) {
    super(message ?? code);
  }
}

/**
 * Admin persistence. Callers MUST have passed assertStaff()/requireStaff();
 * the Supabase implementation uses the service role.
 */
export interface AdminRepo {
  // Products (hidden included)
  listProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  saveProduct(input: ProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  setProductStatus(id: string, status: ProductStatus): Promise<void>;
  /** Mens tab tick: the piece shows up when customers search "mens". */
  setForMen(id: string, value: boolean): Promise<void>;
  /** Approved price change (owner approvals): price and was price only. */
  setPrices(id: string, price: number, compareAtPrice: number | null): Promise<void>;
  listBrandNames(): Promise<string[]>;
  /** Capital (what a piece cost) by product id — staff only, never on the storefront. */
  productCosts(): Promise<Map<string, number>>;
  setProductCost(productId: string, capital: number | null): Promise<void>;
  // Orders
  listOrders(): Promise<OrderDetail[]>;
  /** Cheap counts for the admin menu badges (runs on every admin page). */
  badgeCounts(): Promise<{ proofs: number; toFulfil: number; consignments: number; review: number }>;
  /** Stamp a pending proof as reviewed (recording it is done by the shared payment path). */
  markPaymentReviewed(paymentId: string, reviewerId: string): Promise<void>;
  rejectPayment(paymentId: string, reviewerId: string, reason: string, holdHours: number): Promise<void>;
  /** Creates a pending manual payment (e.g. cash at meet-up); returns its id for recording. */
  createManualPayment(orderId: string, amount: number, method: PaymentMethod): Promise<string>;
  setFulfillment(orderId: string, status: Extract<OrderStatus, "packed" | "shipped" | "delivered">, courier?: string | null, tracking?: string | null): Promise<void>;
  cancelOrder(orderId: string): Promise<void>;
  /** Deletes the order (items and payments with it) and puts its pieces back on sale. */
  deleteOrder(orderId: string): Promise<void>;
  /**
   * A paid sale that came back: the order is closed as cancelled with a "Returned" note,
   * its payments stop counting as revenue, and its pieces go back on sale.
   */
  markReturned(orderId: string, note: string): Promise<void>;
  setOrderNotes(orderId: string, notes: string | null): Promise<void>;
  /**
   * Edit a purchase record. Contact fields and capital work on any order; payment fields
   * (mode, amount, proof) are only passed for manual sales, whose single payment they rewrite.
   */
  updatePurchase(orderId: string, p: PurchasePatch): Promise<void>;
  // Consignments
  createConsignment(c: ConsignmentInput): Promise<string>;
  listConsignments(): Promise<Consignment[]>;
  updateConsignment(id: string, patch: { status?: ConsignmentStatus; adminNotes?: string | null }): Promise<void>;
  // Customers, settings, reporting
  listCustomers(): Promise<CustomerRow[]>;
  saveSetting(key: string, value: unknown): Promise<void>;
  salesData(sinceIso: string | null): Promise<SalesData>;
}

let repo: AdminRepo | undefined;
export async function getAdminRepo(): Promise<AdminRepo> {
  repo ??= isSupabaseConfigured() ? new (await import("./supabase-repo")).SupabaseAdminRepo() : new (await import("./memory-repo")).MemoryAdminRepo();
  return repo;
}

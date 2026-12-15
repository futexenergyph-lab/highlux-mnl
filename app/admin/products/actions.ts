"use server";
import { canonicalBrand } from "@/lib/brand-options";
import { z } from "zod";
import { assertStaff } from "@/lib/admin/auth";
import { ApprovalSetupError, createRequest } from "@/lib/admin/approvals";
import { AdminError, getAdminRepo } from "@/lib/admin/repo";
import { refreshStorefront, saveProduct } from "@/lib/admin/service";
import { logProductEvent, productHistory, statusText } from "@/lib/product-history";
import { CATEGORIES } from "@/lib/catalog";
import { CONDITION_LABELS, INCLUSION_OPTIONS, type CategorySlug, type ConditionGrade } from "@/lib/types";

const url = z.string().trim().max(2000).refine((u) => u.startsWith("/") || /^https:\/\//.test(u), "Must be an https:// or site-relative URL");
const optUrl = z.union([url, z.literal("").transform(() => null), z.null()]);
const optText = (max: number) => z.union([z.string().trim().max(max).transform((s) => s || null), z.null()]);

const schema = z
  .object({
    id: z.string().uuid().optional(),
    brandName: z.string().trim().min(1, "Brand is required").max(80).transform(canonicalBrand),
    model: z.string().trim().min(1, "Model is required").max(120),
    title: z.string().trim().min(3, "Title is required").max(200),
    slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "URL slug: lowercase letters, numbers and dashes").max(120),
    category: z.enum(CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]]),
    subCategory: z.string().trim().min(1, "Choose a type").max(40, "Type is too long"),
    price: z.coerce.number().positive("Price must be more than 0").max(100_000_000),
    compareAtPrice: z.union([z.coerce.number().positive(), z.literal("").transform(() => null), z.null()]),
    capital: z.union([z.coerce.number().min(0, "Capital can't be negative").max(100_000_000), z.literal("").transform(() => null), z.null()]).optional(),
    condition: z.enum(Object.keys(CONDITION_LABELS) as [ConditionGrade, ...ConditionGrade[]]),
    conditionNotes: optText(2000),
    inclusions: z.array(z.enum(INCLUSION_OPTIONS)).max(INCLUSION_OPTIONS.length),
    authenticityMethod: optText(300),
    authenticityCertificateUrl: optUrl,
    specs: z.record(z.string().trim().min(1).max(40), z.string().trim().max(300)).transform((o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v))),
    color: optText(40),
    description: optText(5000),
    videoUrl: optUrl,
    status: z.enum(["available", "reserved", "sold", "hidden"]),
    featured: z.boolean(),
    forMen: z.boolean().optional(),
    images: z.array(z.object({ url, alt: z.string().trim().max(200) })).max(15, "Up to 15 photos"),
  })
  .superRefine((v, ctx) => {
    const cat = CATEGORIES.find((c) => c.slug === v.category)!;
    // Listed types are stored by slug; "Others" stores the typed name. Reject another category's slug.
    const otherCat = CATEGORIES.some((c) => c.slug !== cat.slug && c.subCategories.some((s) => s.slug === v.subCategory));
    if (otherCat && !cat.subCategories.some((s) => s.slug === v.subCategory)) ctx.addIssue({ code: "custom", path: ["subCategory"], message: "Choose a type for this category" });
    if (v.compareAtPrice != null && v.compareAtPrice <= v.price) ctx.addIssue({ code: "custom", path: ["compareAtPrice"], message: "“Was” price must be higher than the price" });
    if (v.status !== "hidden" && v.images.length === 0) ctx.addIssue({ code: "custom", path: ["images"], message: "Add at least one photo (or save as Hidden)" });
  });

export type ProductPayload = z.input<typeof schema>;
export type SaveResult = { ok: true; id: string; url: string; warning?: string; pending?: string } | { ok: false; error: string; field?: string };

export async function saveProductAction(payload: ProductPayload): Promise<SaveResult> {
  const staff = await assertStaff();
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, error: i.message, field: String(i.path[0] ?? "") };
  }
  try {
    const { capital: typedCapital, forMen, ...typed } = parsed.data;
    // Non-owners never see or change capital.
    const capital = staff.owner ? typedCapital : undefined;
    let input = typed;
    let pending: string | undefined;
    // Non-owners: a new price / was price on an existing listing waits for an owner's approval; the rest saves now.
    const before = !staff.owner && typed.id ? await (await getAdminRepo()).getProduct(typed.id) : null;
    if (before && (before.price !== typed.price || (before.compareAtPrice ?? null) !== (typed.compareAtPrice ?? null))) {
      await createRequest({
        productId: before.id,
        kind: "price",
        price: typed.price,
        compareAtPrice: typed.compareAtPrice ?? null,
        productTitle: before.title,
        oldPrice: before.price,
        oldCompareAtPrice: before.compareAtPrice ?? null,
        requestedBy: staff.fullName ?? staff.email,
      });
      input = { ...typed, price: before.price, compareAtPrice: before.compareAtPrice ?? null };
      pending = "The price change was sent to the owner for approval. Everything else is saved.";
    }
    const p = await saveProduct(input, capital);
    // Mens Bag tick (same as the Mens tab). Never blocks the save.
    let menWarning: string | undefined;
    if (forMen !== undefined && forMen !== !!p.forMen) {
      await (await getAdminRepo())
        .setForMen(p.id, forMen)
        .then(() => refreshStorefront([p]))
        .catch((e) => (menWarning = e instanceof AdminError ? e.message : "The Mens Bag tick couldn't be saved."));
    }
    return { ok: true, id: p.id, url: `/${p.category}/${p.slug}`, warning: p.capitalError ?? menWarning, pending };
  } catch (e) {
    if (e instanceof ApprovalSetupError) return { ok: false, error: "Price changes need the owner's approval, but approvals aren't set up yet. Ask the owner to run the latest SQL." };
    if (e instanceof AdminError) return { ok: false, error: e.message, field: e.code === "SLUG_TAKEN" ? "slug" : undefined };
    console.error("[admin] save product failed", e);
    return { ok: false, error: "Couldn't save. Please try again." };
  }
}

export async function setProductStatusAction(id: string, status: "available" | "reserved" | "sold" | "hidden") {
  await assertStaff();
  const repo = await getAdminRepo();
  const before = await repo.getProduct(id);
  try {
    await repo.setProductStatus(id, status);
  } catch (e) {
    return { error: e instanceof AdminError ? e.message : "Couldn't update status." };
  }
  if (before && before.status !== status) await logProductEvent(id, statusText(before.status, status));
  const p = await repo.getProduct(id);
  refreshStorefront(p ? [p] : []);
  return { ok: true };
}

export async function setForMenAction(id: string, value: boolean) {
  await assertStaff();
  const repo = await getAdminRepo();
  try {
    await repo.setForMen(id, value);
  } catch (e) {
    return { error: e instanceof AdminError ? e.message : "Couldn't save — try again." };
  }
  const p = await repo.getProduct(id);
  refreshStorefront(p ? [p] : []);
  return { ok: true };
}

export async function deleteProductAction(id: string): Promise<{ ok?: true; pending?: string; error?: string }> {
  const staff = await assertStaff();
  const repo = await getAdminRepo();
  const p = await repo.getProduct(id);
  // Non-owners: the delete waits for an owner's approval.
  if (!staff.owner) {
    if (!p) return { error: "This piece no longer exists." };
    try {
      await createRequest({ productId: p.id, kind: "delete", price: null, compareAtPrice: null, productTitle: p.title, oldPrice: p.price, oldCompareAtPrice: p.compareAtPrice ?? null, requestedBy: staff.fullName ?? staff.email });
    } catch {
      return { error: "Deleting needs the owner's approval, but approvals aren't set up yet. Ask the owner to run the latest SQL." };
    }
    return { ok: true, pending: "Delete request sent to the owner for approval." };
  }
  try {
    await repo.deleteProduct(id);
  } catch (e) {
    return { error: e instanceof AdminError ? e.message : "Couldn't delete." };
  }
  refreshStorefront(p ? [p] : []);
  return { ok: true };
}

/** ⋮ → Product history: the piece's timeline (edits, status, bidding, flash sales, sales), newest first. */
export async function productHistoryAction(id: string) {
  await assertStaff();
  const p = await (await getAdminRepo()).getProduct(id);
  if (!p) return { error: "This piece no longer exists." };
  return { entries: await productHistory(p) };
}

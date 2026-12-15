import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { authMode, getCurrentUser } from "@/lib/auth/server";
import type { SessionUser } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * `owner`: full access (capital, approvals). Other staff/admins can do everything except see capital / profit,
 * and their price changes and listing deletes wait for an owner's approval.
 */
export type StaffUser = SessionUser & { role: "staff" | "admin"; owner: boolean };

/** Demo mode: these emails are admins (comma-separated); owners default to the same list. */
const list = (v: string) => v.toLowerCase().split(",").map((s) => s.trim());
const demoAdmins = () => list(process.env.DEMO_ADMIN_EMAILS ?? "admin@highluxmnl.com");
const demoOwners = () => list(process.env.DEMO_OWNER_EMAILS ?? process.env.DEMO_ADMIN_EMAILS ?? "admin@highluxmnl.com");

/** The signed-in user if they're staff/admin (profiles.role), else null. */
export const getStaffUser = cache(async (): Promise<StaffUser | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  if (authMode() === "demo") return demoAdmins().includes(user.email) ? { ...user, role: "admin", owner: demoOwners().includes(user.email) } : null;
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "staff" && data?.role !== "admin") return null;
  // Until the owner SQL has been run (no is_owner column yet), every admin keeps full access as before.
  const o = await db.from("profiles").select("is_owner").eq("id", user.id).maybeSingle();
  const owner = o.error ? true : !!(o.data as { is_owner?: boolean } | null)?.is_owner;
  return { ...user, role: data.role, owner };
});

/** Whether this account is staff/admin, looked up by id/email (used right after sign-in, before the session cookie is readable). */
export async function isStaffAccount(id: string, email: string) {
  if (authMode() === "demo") return demoAdmins().includes(email.toLowerCase());
  const { data } = await createAdminClient().from("profiles").select("role").eq("id", id).maybeSingle();
  return data?.role === "staff" || data?.role === "admin";
}

/** Admin pages: guests go to sign-in; signed-in non-staff get a 404 (the admin isn't advertised). */
export async function requireStaff(returnTo = "/admin") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  const staff = await getStaffUser();
  if (!staff) notFound();
  return staff;
}

/** Owner-only actions (capital, approvals). */
export async function assertOwner() {
  const staff = await getStaffUser();
  if (!staff?.owner) throw new Error("Forbidden");
  return staff;
}

/** Admin server actions and API routes: every one must call this (layouts don't protect actions). */
export async function assertStaff() {
  const staff = await getStaffUser();
  if (!staff) throw new Error("Forbidden");
  return staff;
}

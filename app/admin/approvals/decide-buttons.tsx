"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { btnGold, btnOutline } from "@/components/admin/ui";
import { decideRequestAction } from "./actions";

export function DecideButtons({ id, kind }: { id: string; kind: "price" | "delete" }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"yes" | "no" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const go = async (approve: boolean) => {
    if (approve && kind === "delete" && !confirm("Approve and permanently delete this listing?")) return;
    setBusy(approve ? "yes" : "no");
    setError(null);
    const r = await decideRequestAction(id, approve);
    setBusy(null);
    if (r.error) setError(r.error);
    router.refresh();
  };
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <button type="button" disabled={!!busy} onClick={() => go(true)} className={`${btnGold} flex-1`}>
          <Check className="h-4 w-4" /> {busy === "yes" ? "Approving…" : "Approve"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => go(false)} className={`${btnOutline} flex-1`}>
          <X className="h-4 w-4" /> {busy === "no" ? "Rejecting…" : "Reject"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-300" role="alert">{error}</p>}
    </div>
  );
}

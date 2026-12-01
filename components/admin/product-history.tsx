"use client";
import * as React from "react";
import { Gavel, History, Loader2, Pencil, Receipt, Sparkles, Tag, X, Zap } from "lucide-react";
import { productHistoryAction } from "@/app/admin/products/actions";

type Entry = { at: string; kind: "listed" | "edit" | "status" | "bidding" | "flash" | "sale"; text: string };
const ICON = { listed: Sparkles, edit: Pencil, status: Tag, bidding: Gavel, flash: Zap, sale: Receipt } as const;
const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

/** Popup timeline for one piece: edits, status changes, bidding, flash sales and sales, newest first. */
export function ProductHistoryDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const [entries, setEntries] = React.useState<Entry[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    productHistoryAction(id).then((r) => ("error" in r && r.error ? setError(r.error) : setEntries((r as { entries: Entry[] }).entries)));
  }, [id]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="flex max-h-[85vh] w-full max-w-md flex-col border border-gold/30 bg-ink shadow-luxe" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-gold/15 px-4 py-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-serif text-xl text-cream"><History className="h-4 w-4 text-gold" /> Product history</h2>
            <p className="truncate text-xs text-cream-dim">{title}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-cream-muted hover:text-cream" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {error && <p className="text-sm text-red-300">{error}</p>}
          {!entries && !error && <p className="flex items-center gap-2 text-sm text-cream-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
          {entries && (
            <ol className="relative space-y-4 border-l border-gold/25 pl-5">
              {entries.map((e, i) => {
                const Icon = ICON[e.kind];
                return (
                  <li key={i} className="relative">
                    <span className="absolute -left-[1.85rem] top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-gold/40 bg-ink"><Icon className="h-3 w-3 text-gold" /></span>
                    <p className="text-[0.7rem] uppercase tracking-wider text-cream-dim">{when(e.at)}</p>
                    <p className="text-sm text-cream">{e.text}</p>
                  </li>
                );
              })}
            </ol>
          )}
          {entries && <p className="mt-4 text-[0.7rem] text-cream-dim">Edits (price, photos, name, status) are recorded from now on. Bidding, flash sales and sales show from their records.</p>}
        </div>
      </div>
    </div>
  );
}

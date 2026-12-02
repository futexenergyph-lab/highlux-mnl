"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { inputCls } from "@/components/admin/ui";

/** Manila calendar day "YYYY-MM-DD", `days` from today. */
const day = (days = 0, base = new Date()) => new Date(base.getTime() + days * 86400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
const monthStart = (offset = 0) => {
  const [y, m] = day().split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return d.toISOString().slice(0, 10);
};
const monthEnd = (offset = 0) => {
  const [y, m] = day().split("-").map(Number);
  return new Date(Date.UTC(y, m + offset, 0)).toISOString().slice(0, 10);
};

/** Sold tab: pick a sold-date range (quick buttons or custom dates). */
export function SoldDateFilter({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const go = (f: string, t: string) => {
    const next = new URLSearchParams(params.toString());
    if (f) next.set("soldFrom", f);
    else next.delete("soldFrom");
    if (t) next.set("soldTo", t);
    else next.delete("soldTo");
    router.push(`${path}?${next.toString()}`);
  };
  const quick: [string, string, string][] = [
    ["All", "", ""],
    ["Today", day(), day()],
    ["Yesterday", day(-1), day(-1)],
    ["Last 7 days", day(-6), day()],
    ["This month", monthStart(), monthEnd()],
    ["Last month", monthStart(-1), monthEnd(-1)],
  ];
  return (
    <div className="mb-5 space-y-2 border border-gold/15 bg-ink p-3">
      <p className="flex items-center gap-1.5 text-[0.65rem] uppercase tracking-[0.14em] text-cream-muted"><CalendarDays className="h-3.5 w-3.5 text-gold" /> Sold date</p>
      <div className="flex flex-wrap gap-1.5">
        {quick.map(([label, f, t]) => {
          const on = f === from && t === to;
          return (
            <button key={label} type="button" onClick={() => go(f, t)} className={`border px-2.5 py-1 text-[0.7rem] uppercase tracking-wider ${on ? "border-gold bg-gold/15 text-gold-light" : "border-gold/25 text-cream-muted hover:border-gold"}`}>
              {label}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block min-w-0">
          <span className="mb-1 block text-[0.6rem] uppercase tracking-wider text-cream-dim">From</span>
          <input type="date" value={from} max={to || undefined} onChange={(e) => go(e.target.value, to)} className={`${inputCls} min-w-0 appearance-none`} />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-[0.6rem] uppercase tracking-wider text-cream-dim">To</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => go(from, e.target.value)} className={`${inputCls} min-w-0 appearance-none`} />
        </label>
      </div>
    </div>
  );
}

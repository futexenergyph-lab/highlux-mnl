"use client";
import * as React from "react";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { Loader2, Plus, X, Zap } from "lucide-react";
import { btnGold, btnOutline, inputCls, labelCls } from "@/components/admin/ui";
import { createFlashEventAction, updateFlashEventAction, type FlashFormState } from "../actions";

const pad = (n: number) => String(n).padStart(2, "0");
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={btnGold}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} {label}
    </button>
  );
}

const DURATIONS = [
  ["3 hours", 3],
  ["6 hours", 6],
  ["1 day", 24],
  ["3 days", 72],
  ["7 days", 168],
] as const;

const TIER_SUGGESTIONS = [10000, 20000, 30000, 50000, 100000];
const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;

/** Price categories for a price range flash sale: "₱20,000 below", "₱30,000 below"… */
function TierEditor({ initial, error }: { initial: number[]; error?: string }) {
  const [tiers, setTiers] = React.useState<number[]>(initial.length ? initial : [20000, 30000]);
  const [draft, setDraft] = React.useState("");
  const add = (n: number) => n > 0 && setTiers((t) => Array.from(new Set([...t, Math.round(n)])).sort((a, b) => a - b));
  const addDraft = () => {
    add(Number(draft));
    setDraft("");
  };
  return (
    <div>
      <span className={labelCls}>Price categories</span>
      <input type="hidden" name="tiers" value={tiers.join(",")} />
      <ul className="mb-2 flex flex-wrap gap-2">
        {tiers.map((t) => (
          <li key={t} className="flex items-center gap-1.5 border border-gold/50 bg-gold/[0.06] py-1.5 pl-3 pr-1.5 text-sm text-cream">
            {peso(t)} below
            <button type="button" onClick={() => setTiers((x) => x.filter((v) => v !== t))} className="p-0.5 text-cream-muted hover:text-red-300" aria-label={`Remove ${peso(t)} below`}><X className="h-3.5 w-3.5" /></button>
          </li>
        ))}
        {tiers.length === 0 && <li className="text-xs text-cream-dim">No categories yet — add one below.</li>}
      </ul>
      <div className="flex gap-2">
        <input
          inputMode="numeric"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraft();
            }
          }}
          className={inputCls}
          placeholder="Amount, e.g. 20000"
        />
        <button type="button" onClick={addDraft} disabled={!Number(draft)} className={`${btnOutline} shrink-0`}><Plus className="h-4 w-4" /> Add</button>
      </div>
      <span className="mt-2 flex flex-wrap gap-1.5">
        {TIER_SUGGESTIONS.filter((n) => !tiers.includes(n)).map((n) => (
          <button key={n} type="button" onClick={() => add(n)} className="border border-gold/25 px-2 py-1 text-[0.65rem] uppercase tracking-wider text-cream-muted hover:border-gold hover:text-gold-light">+ {peso(n)} below</button>
        ))}
      </span>
      <span className="mt-1 block text-xs text-cream-dim">Each category becomes a section on the Flash Sale page. Pieces added to &ldquo;₱20,000 below&rdquo; must have a sale price of ₱20,000 or less.</span>
      {error && <span className="mt-1 block text-xs text-red-300">{error}</span>}
    </div>
  );
}

export function FlashEventForm({ kind, event }: { kind: "website" | "group" | "range"; event?: { id: string; title: string; groupLink: string | null; tiers: number[]; startsAt: string; endsAt: string } }) {
  const group = kind === "group";
  const range = kind === "range";
  const [state, action] = useFormState<FlashFormState, FormData>(event ? updateFlashEventAction : createFlashEventAction, null);
  const [startsAt, setStartsAt] = React.useState("");
  const [endsAt, setEndsAt] = React.useState("");
  const [tz, setTz] = React.useState(-480);
  React.useEffect(() => {
    setTz(new Date().getTimezoneOffset());
    if (event) {
      setStartsAt(local(new Date(event.startsAt)));
      setEndsAt(local(new Date(event.endsAt)));
      return;
    }
    // Default: tonight 8 PM for 1 day (or tomorrow if it's already past 8 PM).
    const d = new Date();
    d.setHours(20, 0, 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    setStartsAt(local(d));
    setEndsAt(local(new Date(d.getTime() + 24 * 3600_000)));
  }, [event]);
  const err = (f: string) => (state?.field === f ? state.error : undefined);
  const setDuration = (h: number) => startsAt && setEndsAt(local(new Date(new Date(startsAt).getTime() + h * 3600_000)));

  return (
    <form action={action} className="max-w-2xl space-y-5 border border-gold/15 bg-ink p-5">
      <input type="hidden" name="tz" value={tz} />
      <input type="hidden" name="kind" value={kind} />
      {event && <input type="hidden" name="id" value={event.id} />}
      {state?.error && !state.field && <p role="alert" className="border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">{state.error}</p>}

      <label className="block">
        <span className={labelCls}>Flash sale title</span>
        <input name="title" required maxLength={120} defaultValue={event?.title} className={inputCls} placeholder={group ? "e.g. Friday Group Flash Sale" : range ? "e.g. 12.12 Price Range Sale" : "e.g. 11.11 Flash Sale"} />
        {err("title") && <span className="mt-1 block text-xs text-red-300">{err("title")}</span>}
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className={labelCls}>Starts (date and time)</span>
          <input name="startsAt" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={`${inputCls} min-w-0 max-w-full appearance-none`} />
          {err("startsAt") && <span className="mt-1 block text-xs text-red-300">{err("startsAt")}</span>}
        </label>
        <label className="block min-w-0">
          <span className={labelCls}>Ends (date and time)</span>
          <input name="endsAt" type="datetime-local" required value={endsAt} min={startsAt} onChange={(e) => setEndsAt(e.target.value)} className={`${inputCls} min-w-0 max-w-full appearance-none`} />
          <span className="mt-2 flex flex-wrap gap-1.5">
            {DURATIONS.map(([l, h]) => (
              <button key={l} type="button" onClick={() => setDuration(h)} className="border border-gold/25 px-2 py-1 text-[0.65rem] uppercase tracking-wider text-cream-muted hover:border-gold hover:text-gold-light">{l}</button>
            ))}
          </span>
          {err("endsAt") && <span className="mt-1 block text-xs text-red-300">{err("endsAt")}</span>}
        </label>
      </div>

      {range && <TierEditor initial={event?.tiers ?? []} error={err("tiers")} />}

      {group && (
        <label className="block">
          <span className={labelCls}>Link to join the group</span>
          <input name="groupLink" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" defaultValue={event?.groupLink ?? ""} className={inputCls} placeholder="https://invite.viber.com/… (Viber, Messenger, Facebook group)" />
          <span className="mt-1 block text-xs text-cream-dim">Shown as a &ldquo;Join group&rdquo; button so customers can join and comment Mine or Steal.</span>
          {err("groupLink") && <span className="mt-1 block text-xs text-red-300">{err("groupLink")}</span>}
        </label>
      )}

      <p className="border-l-2 border-gold/60 bg-gold/[0.04] px-3 py-2 text-xs leading-relaxed text-cream-muted">
        {group
          ? "Selling happens in the group: customers comment Mine or Steal. The website shows each piece's Mine and Steal prices with a Join group button, but keeps its regular price at checkout."
          : range && !event
          ? "Next, add pieces under each price category with their sale prices. Between the start and the end, the shop shows and charges the sale price; afterwards the regular price comes back by itself."
          : event
          ? "The sale prices follow the new times: they show only between the start and the end."
          : "Next, add the pieces and their sale prices. Between the start and the end, the shop shows and charges the sale price; afterwards the regular price comes back by itself."}
      </p>
      <div className="flex flex-wrap gap-3">
        <Submit label={event ? "Save changes" : "Create flash sale"} />
        <Link href={event ? `/admin/flash-sales/${event.id}` : "/admin/flash-sales"} className={btnOutline}>Cancel</Link>
      </div>
    </form>
  );
}

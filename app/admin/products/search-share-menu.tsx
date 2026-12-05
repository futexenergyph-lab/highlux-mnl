"use client";
import * as React from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, MoreVertical } from "lucide-react";
import { copyText } from "@/lib/client/clipboard";

/** ⋮ beside the admin search: copy a message with the shop search link for what's typed, to send to a client. */
export function SearchShareMenu() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [flash, setFlash] = React.useState<string | null>(null);
  const share = async () => {
    const input = ref.current?.closest("form")?.querySelector<HTMLInputElement>('input[name="q"]');
    const q = input?.value.trim() ?? "";
    if (!q) {
      setFlash("Type what to search first");
      setTimeout(() => setFlash(null), 2200);
      input?.focus();
      return;
    }
    const link = `${window.location.origin}/shop?q=${encodeURIComponent(q)}`;
    fetch(link).catch(() => {}); // warm the page so the link preview loads fast
    await copyText(`Looking for this? Check the link:\n${link}`);
    setFlash("Link copied");
    setTimeout(() => setFlash(null), 2200);
  };
  return (
    <div ref={ref} className="relative shrink-0">
      {flash && <span className="absolute bottom-full right-0 z-10 mb-1 flex items-center gap-1 whitespace-nowrap border border-gold/40 bg-ink px-2 py-1 text-[0.65rem] text-gold-light"><Check className="h-3 w-3" /> {flash}</span>}
      <Dropdown.Root>
        <Dropdown.Trigger type="button" className="flex h-10 w-10 items-center justify-center border border-gold/25 bg-ink-50 text-cream-muted hover:text-cream" aria-label="Search actions">
          <MoreVertical className="h-4 w-4" />
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content align="end" collisionPadding={8} className="z-50 w-64 border border-gold/25 bg-ink py-1 shadow-luxe">
            <Dropdown.Item onSelect={share} className="cursor-pointer px-3 py-2 text-[0.8rem] text-cream outline-none data-[highlighted]:bg-gold/10 data-[highlighted]:text-gold-light">
              Share search link (for clients)
            </Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </div>
  );
}

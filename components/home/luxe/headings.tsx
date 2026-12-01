import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** "HAND-SELECTED / Curated Picks": small spaced eyebrow over a big italic serif title with gold rules. */
export function LuxeHeading({ eyebrow, title, dark = false }: { eyebrow: string; title: string; dark?: boolean }) {
  return (
    <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
      <p className={`font-sans text-[0.68rem] uppercase tracking-[0.32em] sm:text-xs ${dark ? "text-[#d9b867]" : "text-[#6b5a3a]"}`}>{eyebrow}</p>
      <div className="mt-2 flex w-full items-center justify-center gap-4 sm:gap-6">
        <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#b8913f] sm:w-28" />
        <h2 className={`font-serif text-[2.1rem] italic leading-none sm:text-5xl lg:text-[3.4rem] ${dark ? "text-[#f3e2a9]" : "text-[#141210]"}`}>{title}</h2>
        <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#b8913f] sm:w-28" />
      </div>
    </div>
  );
}

export function LuxeButton({ href, children, solid = false }: { href: string; children: React.ReactNode; solid?: boolean }) {
  return (
    <Link
      href={href}
      className={
        solid
          ? "inline-flex items-center gap-2 bg-gold-gradient px-6 py-3 font-sans text-[0.7rem] font-bold uppercase tracking-[0.18em] text-[#141210] ring-1 ring-[#f3e2a9] sm:text-xs"
          : "inline-flex items-center gap-2 border border-[#c9a24a] px-6 py-3 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[#f3e2a9] transition hover:bg-[#c9a24a]/15 sm:text-xs"
      }
    >
      {children}
      <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
    </Link>
  );
}

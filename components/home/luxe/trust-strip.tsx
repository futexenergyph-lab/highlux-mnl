import { Gem, Handshake, RefreshCcw, ShieldCheck } from "lucide-react";

const ITEMS = [
  { Icon: ShieldCheck, title: "Guaranteed", sub: "Authentic" },
  { Icon: RefreshCcw, title: "Money-Back", sub: "Guarantee", note: "if proven fake" },
  { Icon: Handshake, title: "Third-Party", sub: "Authentication" },
  { Icon: Gem, title: "Curated", sub: "Luxury Items" },
];

/** Dark strip of the four promises with gold icons (under the homepage banner, computers only). */
export function TrustStrip() {
  return (
    // Computers only: the phone banner artwork already shows these promises.
    <div className="hidden border-y border-[#c9a24a]/25 bg-[#0d0b09] lg:block">
      <ul className="container grid grid-cols-2 gap-y-5 py-5 lg:grid-cols-4 lg:py-7">
        {ITEMS.map(({ Icon, title, sub, note }, i) => (
          <li key={title} className={`flex items-center justify-center gap-3 px-2 ${i > 0 ? "lg:border-l lg:border-[#c9a24a]/30" : ""}`}>
            <Icon className="h-9 w-9 shrink-0 text-[#d9b867] sm:h-11 sm:w-11" strokeWidth={1.1} />
            <span className="font-sans leading-tight text-[#f3ead8]">
              <span className="block text-[0.78rem] sm:text-[0.95rem]">{title}</span>
              <span className="block text-[0.78rem] sm:text-[0.95rem]">{sub}</span>
              {note && <span className="block text-[0.62rem] text-[#f3ead8]/60 sm:text-[0.72rem]">{note}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

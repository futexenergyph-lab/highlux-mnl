import Link from "next/link";
import { LuxeHeading } from "./headings";

/** Text wordmarks only (no brand logos) in gold, each styled a little differently for a boutique feel. */
const BRANDS: { name: string; slug: string; sub?: string; cls: string }[] = [
  { name: "Hermès", slug: "hermes", sub: "Paris", cls: "font-serif uppercase tracking-[0.12em]" },
  { name: "Chanel", slug: "chanel", cls: "font-sans font-bold uppercase tracking-[0.22em]" },
  { name: "Louis Vuitton", slug: "louis-vuitton", cls: "font-sans uppercase tracking-[0.12em]" },
  { name: "Dior", slug: "dior", cls: "font-serif uppercase tracking-[0.18em]" },
  { name: "Gucci", slug: "gucci", cls: "font-serif uppercase tracking-[0.3em]" },
  { name: "Prada", slug: "prada", cls: "font-serif font-bold uppercase tracking-[0.12em]" },
  { name: "Fendi", slug: "fendi", cls: "font-sans font-bold uppercase tracking-[0.14em]" },
  { name: "YSL", slug: "ysl", sub: "Saint Laurent", cls: "font-serif uppercase tracking-[0.2em]" },
  { name: "Balenciaga", slug: "balenciaga", cls: "font-sans font-bold uppercase tracking-[0.06em]" },
  { name: "Celine", slug: "celine", sub: "Paris", cls: "font-sans uppercase tracking-[0.24em]" },
  { name: "Bottega Veneta", slug: "bottega-veneta", cls: "font-sans uppercase tracking-[0.14em]" },
  { name: "Goyard", slug: "goyard", sub: "Paris", cls: "font-serif uppercase tracking-[0.26em]" },
  { name: "Audemars Piguet", slug: "audemars-piguet", cls: "font-serif italic" },
  { name: "Patek Philippe", slug: "patek-philippe", sub: "Genève", cls: "font-sans uppercase tracking-[0.08em]" },
  { name: "Rolex", slug: "rolex", cls: "font-serif font-bold uppercase tracking-[0.16em]" },
];

export function BrandGrid() {
  return (
    <section className="bg-[#0d0b09] py-14 lg:py-20">
      <div className="container">
        <LuxeHeading eyebrow="The houses we carry" title="Shop by Brand" dark />
        <ul className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-5">
          {BRANDS.map((b) => (
            <li key={b.slug}>
              <Link
                href={`/shop?brand=${b.slug}`}
                className="flex h-16 flex-col items-center justify-center rounded-[4px] border border-[#c9a24a]/45 bg-gradient-to-b from-[#1a1510] to-[#0f0c09] px-1.5 text-center text-[#e8cf8a] transition hover:border-[#e8cf8a] hover:text-[#f6e7b6] sm:h-24"
              >
                <span className={`text-[0.66rem] leading-tight sm:text-lg ${b.cls}`}>{b.name}</span>
                {b.sub && <span className="mt-0.5 font-sans text-[0.45rem] uppercase tracking-[0.3em] text-[#e8cf8a]/75 sm:text-[0.6rem]">{b.sub}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

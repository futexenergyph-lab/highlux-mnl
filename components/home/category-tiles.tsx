import { CATEGORIES } from "@/lib/catalog";
import type { TileSlide } from "@/lib/data";
import { CategoryTile } from "./category-tile";

/** Category tiles with real photos only: a category with no photographed piece (just a dark drawing) is left out. */
export function CategoryTiles({ slides }: { slides: Record<string, TileSlide[]> }) {
  const shown = CATEGORIES.filter((c) => (slides[c.slug] ?? []).length > 0);
  if (!shown.length) return null;
  const cols = shown.length >= 5 ? "lg:grid-cols-5" : shown.length === 4 ? "lg:grid-cols-4" : shown.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return (
    <section aria-label="Shop by category" className="container pt-6 lg:pt-4">
      <ul className={`grid grid-cols-2 gap-3 sm:gap-4 ${cols}`}>
        {shown.map((c, i) => (
          <li key={c.slug} className={i === shown.length - 1 && shown.length % 2 ? "col-span-2 min-w-0 lg:col-span-1" : "min-w-0"}>
            <CategoryTile category={c} slides={slides[c.slug] ?? []} offset={i} wide={i === shown.length - 1 && shown.length % 2 === 1} />
          </li>
        ))}
      </ul>
    </section>
  );
}

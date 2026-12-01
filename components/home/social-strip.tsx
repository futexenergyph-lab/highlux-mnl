import { Facebook, Instagram } from "lucide-react";
import { contactLinks, site } from "@/lib/site";

/**
 * Curated grid linking to Instagram/Facebook. Images are admin-managed in
 * Phase 5; a live Instagram Graph API feed can replace this later.
 */
export function SocialStrip() {
  return (
    <section aria-label="Follow us" className="py-14 lg:py-16">
      <div className="container flex flex-col items-center gap-3 text-center">
        <p className="eyebrow text-gold">Follow the collection</p>
        <h2 className="font-serif text-3xl text-cream sm:text-4xl">@{site.instagram}</h2>
        <div className="mt-1 flex gap-3">
          <a href={contactLinks.instagram()} target="_blank" rel="noopener noreferrer" className="btn-outline-gold px-5 py-2.5 text-[0.68rem]">
            <Instagram className="h-4 w-4" strokeWidth={1.25} /> Instagram
          </a>
          <a href={contactLinks.facebook()} target="_blank" rel="noopener noreferrer" className="btn-outline-gold px-5 py-2.5 text-[0.68rem]">
            <Facebook className="h-4 w-4" strokeWidth={1.25} /> Facebook
          </a>
        </div>
      </div>
    </section>
  );
}

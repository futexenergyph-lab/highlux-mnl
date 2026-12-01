import { Hero } from "@/components/home/hero";
import { CategoryTiles } from "@/components/home/category-tiles";
import { FlashSaleSection } from "@/components/home/flash-sale-section";
import { SectionHeading } from "@/components/home/section-heading";
import Image from "next/image";
import { TrustStrip } from "@/components/home/luxe/trust-strip";
import { LuxeHeading } from "@/components/home/luxe/headings";
import { NewArrivalsBanner } from "@/components/home/luxe/new-arrivals-banner";
import { BrandGrid } from "@/components/home/luxe/brand-grid";
import { NewArrivalsCarousel } from "@/components/home/new-arrivals";
import { Reviews } from "@/components/home/reviews";
import { SocialStrip } from "@/components/home/social-strip";
import { Newsletter } from "@/components/home/newsletter";
import { getCategorySlides, getMostViewed, getHomeContent, getNewArrivals, getReviews } from "@/lib/data";
import { JsonLd } from "@/components/seo/json-ld";
import { contactLinks, site } from "@/lib/site";

export const revalidate = 60;

export default async function HomePage() {
  const [content, arrivals, reviews, featured, slides] = await Promise.all([getHomeContent(), getNewArrivals(10), getReviews(), getMostViewed(12), getCategorySlides()]);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Store",
            name: site.name,
            slogan: site.tagline,
            url: site.url,
            logo: `${site.url}/opengraph-image`,
            email: site.email,
            telephone: site.phone,
            address: { "@type": "PostalAddress", addressLocality: "Quezon City", addressRegion: "Metro Manila", addressCountry: "PH" },
            sameAs: [contactLinks.facebook(), contactLinks.instagram()],
            priceRange: "₱₱₱",
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: site.name,
            url: site.url,
            potentialAction: { "@type": "SearchAction", target: `${site.url}/shop?q={search_term_string}`, "query-input": "required name=search_term_string" },
          },
        ]}
      />
      <Hero content={content} />
      <TrustStrip />
      <FlashSaleSection />
      <CategoryTiles slides={slides} />

      {featured.length > 0 && (
        <section className="relative isolate mt-12 overflow-hidden py-12 lg:mt-16 lg:py-16">
          <Image src="/home/marble.jpg" alt="" fill sizes="100vw" className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-white/35" />
          <div className="container">
            <LuxeHeading eyebrow="Most viewed" title="Curated Picks" />
            <NewArrivalsCarousel products={featured} variant="marble" />
          </div>
        </section>
      )}

      <NewArrivalsBanner />

      {arrivals.length > 0 && (
        <section className="relative isolate overflow-hidden py-12 lg:py-16">
          <Image src="/home/marble.jpg" alt="" fill sizes="100vw" className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-white/35" />
          <div className="container">
            <LuxeHeading eyebrow="Just in" title="Latest Pieces" />
            <NewArrivalsCarousel products={arrivals} variant="marble" />
          </div>
        </section>
      )}

      <BrandGrid />

      <section className="border-t border-gold/10 bg-ink-100 py-16 lg:py-24">
        <div className="container">
          <SectionHeading eyebrow="Trusted by collectors nationwide" title="Client Love" />
          <Reviews reviews={reviews} />
        </div>
      </section>

      <SocialStrip />
      <Newsletter />
    </>
  );
}

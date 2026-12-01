import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { HomeContent } from "@/lib/types";
import { site } from "@/lib/site";

/**
 * Homepage banner artwork: the wide banner on computers, the tall one on phones (with a gold Shop Now
 * button under it). The artwork carries the logo and promises, so the same words are a hidden heading
 * for search and screen readers.
 */
export function Hero({ content }: { content: HomeContent }) {
  return (
    <section className="relative isolate overflow-hidden bg-[#0d0b09]">
      <h1 className="sr-only">
        {content.heroHeadline} — {site.name}. Guaranteed authentic, money-back guarantee if proven fake, third-party authentication (Entrupy and Legit App verified), curated luxury items.
      </h1>

      <Link href={content.heroCtaHref} className="hidden lg:block" aria-label={content.heroCtaLabel}>
        <Image src="/hero/highlux-banner-wide.jpg" alt="" width={2576} height={1288} priority sizes="100vw" className="h-auto w-full" />
      </Link>

      <div className="lg:hidden">
        <Link href={content.heroCtaHref} className="block" aria-label={content.heroCtaLabel}>
          <Image src="/hero/highlux-banner-phone.jpg" alt="" width={1600} height={1243} priority sizes="100vw" className="h-auto w-full" />
        </Link>
        <div className="flex justify-center px-4 pb-6 pt-4">
          <Link
            href={content.heroCtaHref}
            className="inline-flex w-full max-w-sm items-center justify-center gap-2 bg-gold-gradient px-9 py-4 font-sans text-sm font-bold uppercase tracking-[0.25em] text-[#141210] shadow-[0_0_24px_rgba(232,207,138,0.5)] ring-1 ring-[#f3e2a9] transition hover:brightness-110"
          >
            {content.heroCtaLabel}
            <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
          </Link>
        </div>
      </div>
    </section>
  );
}

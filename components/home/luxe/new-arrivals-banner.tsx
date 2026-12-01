import Image from "next/image";
import { LuxeButton } from "./headings";

/** Dark "JUST LANDED / New Arrivals" banner with the bags on a marble pedestal (text above the bags on phones). */
export function NewArrivalsBanner() {
  return (
    <section className="relative isolate overflow-hidden bg-[#0d0b09]">
      <div className="absolute inset-y-0 right-0 -z-10 hidden w-[62%] [mask-image:linear-gradient(to_right,transparent,black_30%)] sm:block">
        <Image src="/home/arrivals-bags.jpg" alt="" fill sizes="62vw" className="object-cover object-center" />
      </div>
      <div className="container flex items-center pb-6 pt-10 sm:min-h-[380px] sm:py-12 lg:min-h-[440px]">
        <div className="max-w-md">
          <p className="font-sans text-[0.68rem] uppercase tracking-[0.32em] text-[#d9b867] sm:text-xs">Just landed</p>
          <h2 className="mt-3 font-serif text-[2.6rem] italic leading-none text-[#f3e2a9] sm:text-6xl">New Arrivals</h2>
          <p className="mt-4 max-w-xs font-sans text-sm leading-relaxed text-[#f3ead8]/80">Discover our latest authenticated pieces, freshly added to the collection.</p>
          <div className="mt-6">
            <LuxeButton href="/shop?sort=newest">Shop new arrivals</LuxeButton>
          </div>
        </div>
      </div>
      <div className="relative aspect-[5/3] w-full sm:hidden">
        <Image src="/home/arrivals-bags.jpg" alt="" fill sizes="100vw" className="object-cover object-center" />
        <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#0d0b09] to-transparent" />
      </div>
    </section>
  );
}

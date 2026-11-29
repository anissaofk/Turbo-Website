"use client";

import { AutivaLogo } from "@/components/layout/AutivaLogo";
import { BodyTypeGrid } from "@/components/search/BodyTypeGrid";
import { HomeHeroSearch } from "@/components/search/HomeHeroSearch";
import { HomeListings } from "@/components/search/HomeListings";
import { useT } from "@/i18n/LanguageProvider";

const heroImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=2200&q=80";

export default function Home() {
  const t = useT();

  return (
    <>
      <section
        className="hero-autiva relative isolate flex min-h-[calc(100svh-65px)] items-center overflow-hidden py-20 sm:py-24 lg:min-h-[86vh]"
        style={{ ["--hero-image" as string]: `url(${heroImage})` }}
      >
        <div className="relative w-full">
          <div className="mx-auto max-w-[1400px] px-4 text-center sm:px-6 lg:px-8">
            <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-display text-[11px] font-bold tracking-[0.24em] text-white/90 uppercase backdrop-blur-md">
              <AutivaLogo size="xs" variant="dark" showWordmark={false} />
              Autiva
            </p>
            <h1 className="hero-title animate-rise delay-1 mx-auto mt-6 max-w-4xl font-display text-[2.6rem] leading-[1.04] font-extrabold tracking-[-0.035em] sm:text-6xl lg:text-7xl">
              {t.home.headline}
            </h1>
            <p className="animate-rise delay-2 mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
              {t.home.subtitle}
            </p>
          </div>

          <div className="mt-10 sm:mt-12">
            <HomeHeroSearch />
          </div>
        </div>
      </section>

      <BodyTypeGrid />
      <HomeListings />
    </>
  );
}

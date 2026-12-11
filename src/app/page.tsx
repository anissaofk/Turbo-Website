"use client";

import { HomePillars } from "@/components/home/HomePillars";
import {
  CompareBar,
  HomeBrands,
  HomeDeals,
  HomeRecent,
  HomeTools,
} from "@/components/home/HomeSections";
import { HomeServices } from "@/components/home/HomeServices";
import { BodyTypeGrid } from "@/components/search/BodyTypeGrid";
import { HomeHeroSearch } from "@/components/search/HomeHeroSearch";
import { useT } from "@/i18n/LanguageProvider";

/** Photo Unsplash (licence Unsplash : usage commercial autorisé) */
const heroImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=2400&q=82";

export default function Home() {
  const t = useT();
  const l = t.landing;

  return (
    <>
      <section
        className="hero-autiva relative isolate overflow-hidden pt-14 pb-10 sm:pt-16 sm:pb-12 lg:pt-20 lg:pb-14"
        style={{ ["--hero-image" as string]: `url(${heroImage})` }}
      >
        <div className="mx-auto max-w-[1400px] px-4 text-center sm:px-6 lg:px-8">
          <h1 className="hero-title animate-rise delay-1 mx-auto max-w-4xl font-display text-[2.35rem] leading-[1.05] font-extrabold tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
            {l.heroTitle1}
            <br />
            <span className="hero-title-accent">{l.heroTitle2}</span>
          </h1>
          <p className="animate-rise delay-2 mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            {l.heroSubtitle}
          </p>
        </div>

        <div className="mt-8 sm:mt-10">
          <HomeHeroSearch />
        </div>

        <div className="animate-rise delay-4 mt-8">
          <HomeServices />
        </div>
      </section>

      <HomePillars />
      <BodyTypeGrid />
      <HomeDeals />
      <HomeRecent />
      <HomeBrands />
      <HomeTools />
      <div className="pb-20" />
      <CompareBar />
    </>
  );
}

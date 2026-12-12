import { lazy, Suspense } from "react";
import Hero from "@/pages/home/Hero";
import CategoryGrid from "@/pages/home/CategoryGrid";
import DisclaimerToast from "@/pages/home/DisclaimerToast";
import GuidesTeaser from "@/pages/home/GuidesTeaser";
import FinalCTA from "@/pages/home/FinalCTA";

const FeaturedCompare = lazy(() => import("@/pages/home/FeaturedCompare"));

export default function Home() {
  return (
    <>
      <Hero />
      <DisclaimerToast />
      <CategoryGrid />
      <Suspense fallback={<div role="status" className="site-container py-10">載入比較表…</div>}>
        <FeaturedCompare />
      </Suspense>
      <GuidesTeaser />
      <FinalCTA />
    </>
  );
}

import { BentoFeatures } from "@/components/landing/BentoFeatures";
import { FaqSection } from "@/components/landing/FaqSection";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { MetricsTicker } from "@/components/landing/MetricsTicker";
import { Navbar } from "@/components/landing/Navbar";
import { PricingSection } from "@/components/landing/PricingSection";
import { RoiCalculator } from "@/components/landing/RoiCalculator";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <HeroDemo />
        <MetricsTicker />
        <BentoFeatures />
        <RoiCalculator />
        <PricingSection />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}

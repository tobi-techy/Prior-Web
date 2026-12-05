import { Adapters } from "@/components/marketing/adapters";
import { Builders } from "@/components/marketing/builders";
import { CtaBand } from "@/components/marketing/cta-band";
import { Features } from "@/components/marketing/features";
import { Footer } from "@/components/marketing/footer";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { LogoSprite } from "@/components/marketing/logo-sprite";
import { Notebook } from "@/components/marketing/notebook";
import { Playbooks } from "@/components/marketing/playbooks";
import { Principles } from "@/components/marketing/principles";
import { Problem } from "@/components/marketing/problem";
import { Reveal } from "@/components/marketing/reveal";

export default function LandingPage() {
  return (
    <div className="mk-root" id="top">
      <LogoSprite />
      <Hero />
      <main>
        <Problem />
        <Features />
        <Playbooks />
        <HowItWorks />
        <Notebook />
        <Builders />
        <Adapters />
        <Principles />
        <CtaBand />
      </main>
      <Footer />
      <Reveal />
    </div>
  );
}

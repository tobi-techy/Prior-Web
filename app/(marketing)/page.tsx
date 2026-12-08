import { headers } from "next/headers";
import { Builders } from "@/components/marketing/builders";
import { CtaBand } from "@/components/marketing/cta-band";
import { Features } from "@/components/marketing/features";
import { Footer } from "@/components/marketing/footer";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { LogoSprite } from "@/components/marketing/logo-sprite";
import { Playbooks } from "@/components/marketing/playbooks";
import { Problem } from "@/components/marketing/problem";
import { Reveal } from "@/components/marketing/reveal";

/**
 * Before first paint: the landing is dark unless the visitor picked Light (next-themes stores it under "theme").
 * Nonced for the CSP in middleware.ts.
 */
const THEME_SCRIPT = `try{document.documentElement.setAttribute("data-mk-theme",localStorage.getItem("theme")==="light"?"light":"dark")}catch(e){}`;

export default async function LandingPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <div className="mk-root" id="top">
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <LogoSprite />
      <Hero />
      <main>
        <Problem />
        <Features />
        <Playbooks />
        <HowItWorks />
        <Builders />
        <CtaBand />
      </main>
      <Footer />
      <Reveal />
    </div>
  );
}

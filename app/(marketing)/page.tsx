import type { Metadata } from "next";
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
import { CardMotion } from "@/components/marketing/card-motion";
import { Reveal } from "@/components/marketing/reveal";

/** The one public page, so it is the only one that claims a canonical URL. */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://prior.dev").replace(/\/$/, "");
const DESCRIPTION =
  "Prior gives your agent memory and a trace of every decision. Each trade becomes a Case, wins become Playbooks, losses become Rules.";

/** SoftwareApplication, not Organization: what the page actually sells, with no price claim beyond free to start. */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Prior",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  url: SITE,
  description: DESCRIPTION,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Case-by-case decision traces",
    "Rules learned from settled losses",
    "Playbooks learned from wins",
    "Time-honest replay with a lookahead audit",
  ],
};

/**
 * Before first paint: the landing is dark unless the visitor picked Light (next-themes stores it under "theme").
 * Nonced for the CSP in middleware.ts, which is also why the JSON-LD below carries the same nonce.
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
      <CardMotion />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}

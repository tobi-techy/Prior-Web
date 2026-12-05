import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { ThemeProvider } from "@/components/theme-provider";
import "@/styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const TITLE = "prior · memory and tracing for trading agents";
const DESCRIPTION =
  "Prior gives your agent memory and a trace of every decision. Each trade becomes a Case, wins become Playbooks, losses become Rules.";

/** Absolute OG and icon URLs need the origin, which is only known per request (workers.dev or a custom domain). */
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return {
    metadataBase: new URL(`${proto}://${host}`),
    title: { default: TITLE, template: "%s · prior" },
    description: DESCRIPTION,
    applicationName: "prior",
    icons: { icon: "/favicon.svg" },
    openGraph: {
      type: "website",
      siteName: "prior",
      title: TITLE,
      description: DESCRIPTION,
      images: [{ url: "/img/prior-band-art.jpg", alt: "prior" }],
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/img/prior-band-art.jpg"] },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body>
        <ThemeProvider nonce={nonce}>{children}</ThemeProvider>
      </body>
    </html>
  );
}

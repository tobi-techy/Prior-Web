/* eslint-disable @next/next/no-img-element -- small local brand logo */
/**
 * "Data by Coingecko API" with the official Coingecko symbol (brand kit, CG-Symbol.svg), linked to the API page.
 * Required on every screen that shows market data (Superteam x Coingecko Long Tail rules; Coingecko attribution guide).
 */
export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-[12px] leading-4 text-sub transition-colors hover:text-ink ${className}`}
    >
      <img src="/logos/coingecko.svg" alt="Coingecko" width={14} height={14} style={{ width: 14, height: 14 }} />
      <span>Data by Coingecko API</span>
    </a>
  );
}

/* eslint-disable @next/next/no-img-element -- tiny local coin avatars, no optimisation needed */
import { COIN_IMAGES } from "@/lib/api/map/common";

/** Coin avatar. Coins without a bundled image render a lettered disc instead of a broken image. */
export function Coin({ coin, size = 18, className = "" }: { coin: string; size?: number; className?: string }) {
  if (!COIN_IMAGES.has(coin))
    return (
      <span
        aria-hidden="true"
        className={`coin inline-grid place-items-center border border-ln bg-soft font-mono text-ink ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.45)) }}
      >
        {(coin[0] ?? "?").toUpperCase()}
      </span>
    );
  return <img src={`/coins/${coin}.${["bome", "mew", "pnut"].includes(coin) ? "png" : "jpg"}`} alt="" width={size} height={size} className={`coin ${className}`} style={{ width: size, height: size }} />;
}

export function VenueLogo({ venue, size = 16 }: { venue: "jupiter" | "phoenix"; size?: number }) {
  return <img src={venue === "jupiter" ? "/logos/jupiter.svg" : "/logos/phoenix.png"} alt="" width={size} height={size} style={{ width: size, height: size }} />;
}

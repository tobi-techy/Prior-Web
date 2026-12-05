/* eslint-disable @next/next/no-img-element -- tiny local coin avatars, no optimisation needed */
export function Coin({ coin, size = 18, className = "" }: { coin: string; size?: number; className?: string }) {
  return <img src={`/coins/${coin}.${["bome", "mew", "pnut"].includes(coin) ? "png" : "jpg"}`} alt="" width={size} height={size} className={`coin ${className}`} style={{ width: size, height: size }} />;
}

export function VenueLogo({ venue, size = 16 }: { venue: "jupiter" | "phoenix"; size?: number }) {
  return <img src={venue === "jupiter" ? "/logos/jupiter.svg" : "/logos/phoenix.png"} alt="" width={size} height={size} style={{ width: size, height: size }} />;
}

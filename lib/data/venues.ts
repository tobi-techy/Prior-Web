import type { Venue } from "@/lib/types";

export const VENUES: Venue[] = [
  { id: "jupiter", name: "Jupiter", logo: "/logos/jupiter.svg", description: "Swaps and Jupiter Predict markets. Prior reads fills to settle cases.", status: "Connected", meta: "1,284 / 24h", config: "adapters:\n  jupiter:\n    venues: [swap, predict]\n    settle_with: fills" },
  { id: "phoenix", name: "Phoenix", logo: "/logos/phoenix.png", description: "Perps order book. Fills and funding flow into check-backs.", status: "Connected", meta: "312 / 24h", config: "adapters:\n  phoenix:\n    markets: [SOL-PERP]\n    settle_with: fills+funding" },
  { id: "pumpfun", name: "Pump.fun", glyph: "PF", description: "New launches with holder and deployer signals for recall.", status: "Available", meta: "Not connected" },
  { id: "sak", name: "Solana Agent Kit", glyph: "SAK", description: "Plugin that calls prior_check before every trade and prior_log after.", status: "In review", meta: "PR open" },
  { id: "mcp", name: "Hosted MCP", glyph: "MCP", description: "One URL for Claude, Cursor and any MCP agent. Tools: prior_check, prior_log.", status: "Coming", meta: "With API deploy" },
  { id: "eliza", name: "ElizaOS", glyph: "EOS", description: "Action provider for Eliza agents.", status: "Planned", meta: "After launch" },
  { id: "webhook", name: "Webhook", glyph: "{ }", description: "Post your own fills and outcomes from any venue.", status: "Available", meta: "Not connected" },
];

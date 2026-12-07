/**
 * On-chain proof for a case's execution: the transaction signature, where to check it, and what
 * filled. Pure, so the case list, the case panel and the tests share one reading of the API.
 *
 * `execution` is null when the agent never sent the trade (the API calls that "paper"), and
 * undefined when the response did not carry the field at all (the list API, before it adds it).
 */
import type { ApiExecution } from "@/lib/api/schemas";

export interface ExecutionProof {
  /** filled, partial, failed, not_sent, or paper when the case has no execution. */
  status: string;
  txSig: string | null;
  /** The API's explorer_url, else Solscan for the signature, else null. */
  explorerUrl: string | null;
  filledPct: number | null;
  slippagePct: number | null;
  feesUsd: number | null;
  fills: number;
}

const SOLSCAN_TX = "https://solscan.io/tx/";

const EXPLORER_NAMES: Record<string, string> = {
  "solscan.io": "Solscan",
  "explorer.solana.com": "Solana Explorer",
  "solana.fm": "SolanaFM",
};

/** The name to put after "View on" for an explorer link: Solscan, Solana Explorer, SolanaFM, else its host. */
export function explorerName(url: string | null | undefined): string {
  if (!url) return "Solscan";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return EXPLORER_NAMES[host] ?? host;
  } catch {
    return "Solscan";
  }
}

/** True for a case the API calls synthetic or recorded in `env: test`: seeded data with no real trade behind it. */
export function isDemoCase(c: { synthetic?: boolean; env?: "test" | "live" }): boolean {
  return Boolean(c.synthetic || c.env === "test");
}

/** First 4 and last 4 characters of a signature, joined by an ellipsis. Short values stay whole. */
export function shortSig(sig: string): string {
  const s = sig.trim();
  return s.length <= 11 ? s : `${s.slice(0, 4)}…${s.slice(-4)}`;
}

/** Where to verify a transaction: the API's explorer_url when it sends one, else Solscan. Only http(s) links pass. */
export function explorerUrlFor(txSig: string | null | undefined, explorerUrl?: string | null): string | null {
  const given = explorerUrl?.trim();
  if (given && /^https?:\/\//i.test(given)) return given;
  const sig = txSig?.trim();
  return sig ? `${SOLSCAN_TX}${encodeURIComponent(sig)}` : null;
}

/** The proof for one case. Null means the response said nothing about execution. */
export function proofOf(execution: ApiExecution | null | undefined): ExecutionProof | null {
  if (execution === undefined) return null;
  if (execution === null) return { status: "paper", txSig: null, explorerUrl: null, filledPct: null, slippagePct: null, feesUsd: null, fills: 0 };
  const txSig = execution.tx_sig?.trim() || null;
  return {
    status: execution.status,
    txSig,
    explorerUrl: explorerUrlFor(txSig, execution.explorer_url),
    filledPct: execution.filled_pct ?? null,
    slippagePct: execution.slippage_pct ?? null,
    feesUsd: execution.fees_usd ?? null,
    fills: execution.fills?.length ?? 0,
  };
}

const STATUS_WORDS: Record<string, string> = { paper: "Paper", not_sent: "Not sent", filled: "Filled", partial: "Partial fill", failed: "Failed" };

/** Plain word for an execution status: Paper, Filled, Partial fill, Failed, Not sent. */
export function statusLabel(status: string): string {
  return STATUS_WORDS[status] ?? status.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** What a row shows for the proof: the short signature when there is one, else the status word. */
export function proofLabel(p: ExecutionProof): string {
  return p.txSig ? shortSig(p.txSig) : statusLabel(p.status);
}

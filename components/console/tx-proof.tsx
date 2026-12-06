import { explorerName, proofLabel, statusLabel, type ExecutionProof } from "@/lib/proof";

const pct = (v: number | null, d = 2) => (v == null ? null : `${v.toFixed(d)}%`);
const usd = (v: number | null) => (v == null ? null : `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`);

/**
 * One-line proof for a table cell: the signature shortened in mono with a link to the explorer,
 * or the execution status in words (Paper, Failed) when nothing went on chain.
 * `proof` undefined or null means the response did not carry execution, so the cell says so plainly.
 */
export function TxCell({ proof, synthetic }: { proof: ExecutionProof | null | undefined; synthetic?: boolean }) {
  if (synthetic) return <span className="text-sub" title="Synthetic case: seeded demo data, so there is no transaction to verify.">—</span>;
  if (!proof) return <span className="text-sub" title="This list does not carry execution yet. Open the case for its proof.">—</span>;
  if (proof.txSig && proof.explorerUrl) {
    const on = explorerName(proof.explorerUrl);
    return (
      <a
        href={proof.explorerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono text-xs text-ink underline decoration-ln underline-offset-[3px] hover:decoration-ink"
        title={`${proof.txSig} · View on ${on}`}
        aria-label={`Transaction ${proofLabel(proof)}, view on ${on}`}
        onClick={(e) => e.stopPropagation()}
      >
        {proofLabel(proof)}
      </a>
    );
  }
  return <span className="text-sub">{statusLabel(proof.status)}</span>;
}

/** Key/value rows for the case panel: status, signature with its Solscan link, and the fill numbers the API sent. */
export function proofRows(proof: ExecutionProof): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [{ label: "Status", value: statusLabel(proof.status) }];
  const filled = pct(proof.filledPct, 1);
  const slip = pct(proof.slippagePct);
  const fees = usd(proof.feesUsd);
  if (filled) rows.push({ label: "Filled", value: filled });
  if (slip) rows.push({ label: "Slippage", value: slip });
  if (fees) rows.push({ label: "Fees", value: fees });
  if (proof.fills) rows.push({ label: "Fills", value: String(proof.fills) });
  return rows;
}

/** The Execution block in the case panel. Says Paper when the agent never sent the trade. */
export function TxProof({ proof }: { proof: ExecutionProof }) {
  return (
    <div>
      <div className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
        <span className="text-sub">Transaction</span>
        <span className="ml-auto inline-flex items-center gap-2 text-ink">
          {proof.txSig ? (
            <>
              <span className="font-mono text-xs" title={proof.txSig}>
                {proofLabel(proof)}
              </span>
              {proof.explorerUrl ? (
                <a href={proof.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline decoration-ln underline-offset-[3px] hover:decoration-ink">
                  View on {explorerName(proof.explorerUrl)}
                </a>
              ) : null}
            </>
          ) : (
            <span className="text-xs text-sub">{proof.status === "paper" ? "Paper, no transaction" : `${statusLabel(proof.status)}, no transaction`}</span>
          )}
        </span>
      </div>
      {proofRows(proof).map((r) => (
        <div key={r.label} className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
          <span className="text-sub">{r.label}</span>
          <span className="ml-auto font-mono text-xs text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

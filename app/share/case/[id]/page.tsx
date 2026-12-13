import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/marketing/logo";
import { isLive } from "@/lib/api/config";
import { mapCase, parseCase } from "@/lib/api/map/cases";
import { call } from "@/lib/api/server/upstream";
import { isMultiAuth } from "@/lib/auth/mode";
import { usd } from "@/lib/format";
import { proofOf, statusLabel } from "@/lib/proof";
import { shareSecret, verifyShareToken } from "@/lib/share/link";
import { watLong } from "@/lib/time";
import { CoinGeckoAttribution } from "@/components/ui/coingecko-attribution";

/**
 * A read-only Case, for someone the operator sent the link to.
 *
 * The link carries a signed expiry (lib/share/link.ts); without a valid signature this page is a
 * 404, not a login wall, so a leaked or guessed id opens nothing. Only single mode can serve it: the
 * console needs one long-lived read key to answer a visitor who has no session.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared case",
  robots: { index: false, follow: false, nocache: true },
};

export default async function SharedCasePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const token = Array.isArray(query.t) ? query.t[0] : query.t;

  if (!isLive || isMultiAuth()) notFound();
  const verdict = verifyShareToken(id, token, shareSecret());
  if (!verdict.ok) notFound();

  let c;
  try {
    const entry = await call(`/v1/cases/${encodeURIComponent(id)}`);
    if (entry.status >= 300) notFound();
    c = parseCase(JSON.parse(entry.body));
  } catch {
    notFound();
  }

  const row = mapCase(c);
  const proof = proofOf(c.execution);
  const facts = Object.entries(c.snapshot.facts)
    .filter(([, value]) => typeof value === "number")
    .slice(0, 8);
  const recalled = (c.recalled?.retrieved ?? []).filter((r) => r.type === "rule");
  const size = c.size ? `${c.size.quote_amount.toLocaleString("en-US")} ${c.size.quote_ccy}` : null;
  const expires = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(
    new Date(verdict.expiresAt),
  );

  return (
    <div className="min-h-screen bg-bg text-tx">
      <header className="border-b border-ln">
        <div className="mx-auto flex h-14 w-full max-w-[820px] items-center gap-3 px-5">
          <Logo href="/" />
          <span className="pill ml-auto">Read-only link</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] px-5 py-10">
        <p className="font-mono text-xs tracking-[0.06em] text-sub uppercase">Case · {row.id}</p>
        <h1 className="mt-2 text-[26px] leading-9 font-semibold tracking-[-0.5px] text-ink">
          {row.decision} ${row.token}
        </h1>
        <p className="mt-1 text-sub">
          Decided {watLong(c.decided_at)} · {statusLabel(proof?.status ?? "paper")}
        </p>

        <section className="mt-6 grid grid-cols-3 rounded-xl border border-ln max-[640px]:grid-cols-1">
          {[
            { label: "Outcome", value: row.outcome },
            { label: "P&L", value: row.pnlUsd == null ? "Unsettled" : usd(row.pnlUsd, { sign: true }) },
            { label: "Size", value: size ?? "—" },
          ].map((s, i) => (
            <div key={s.label} className={`p-5 ${i ? "border-l border-ln max-[640px]:border-t max-[640px]:border-l-0" : ""}`}>
              <p className="text-xs text-sub">{s.label}</p>
              <p className="mt-1 text-lg font-semibold tracking-[-0.3px] tabular-nums">{s.value}</p>
            </div>
          ))}
        </section>

        {c.reasoning ? (
          <section className="mt-6 rounded-xl border border-ln p-5">
            <p className="font-mono text-xs tracking-[0.06em] text-sub uppercase">Why</p>
            <p className="mt-2 text-[15px] leading-6 text-ink">{c.reasoning}</p>
          </section>
        ) : null}

        {recalled.length ? (
          <section className="mt-6 rounded-xl border border-ln">
            <p className="border-b border-ln px-5 py-3 font-mono text-xs tracking-[0.06em] text-sub uppercase">What Prior recalled</p>
            <ul>
              {recalled.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3 [&+li]:border-t [&+li]:border-ln">
                  <span className="chip">{r.id}</span>
                  <span className={`ml-auto text-xs ${r.matched ? "text-ink" : "text-sub"}`}>{r.matched ? "Matched" : "Did not fire"}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {facts.length ? (
          <section className="mt-6 rounded-xl border border-ln">
            <p className="border-b border-ln px-5 py-3 font-mono text-xs tracking-[0.06em] text-sub uppercase">Snapshot facts</p>
            <dl className="grid grid-cols-2 gap-x-6 px-5 py-4 max-[640px]:grid-cols-1">
              {facts.map(([key, value]) => (
                <div key={key} className="flex min-h-8 items-center gap-3 border-b border-ln last:border-b-0">
                  <dt className="font-mono text-xs text-sub">{key.replace(/_/g, " ")}</dt>
                  <dd className="ml-auto font-mono text-xs text-ink">{(value as number).toLocaleString("en-US")}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {proof?.txSig && proof.explorerUrl ? (
          <p className="mt-6 text-xs text-sub">
            Execution{" "}
            <a href={proof.explorerUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-ink underline decoration-ln underline-offset-[3px] hover:decoration-ink">
              {proof.txSig.slice(0, 6)}…{proof.txSig.slice(-4)}
            </a>{" "}
            on chain.
          </p>
        ) : null}

        <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-ln pt-6 text-sm text-sub">
          <span>Link expires {expires}.</span>
          <CoinGeckoAttribution />
          <Link href="/sign-up" rel="noreferrer" className="btn btn-ink ml-auto">
            Give your agent memory →
          </Link>
        </footer>
      </main>
    </div>
  );
}

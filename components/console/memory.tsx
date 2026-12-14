"use client";

import dynamic from "next/dynamic";
import { Gate, ScreenSkeleton } from "@/components/data/screen-state";
import { GRAPH_CASE_LIMIT, isLive } from "@/lib/api/config";
import { useMemoryGraph, useRules } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import type { Rule } from "@/lib/types";
import { memoryHygiene } from "@/lib/memory-hygiene";
import { HygieneNotice } from "./hygiene-notice";

/** The graph is the heaviest client module on this screen; it loads after the header paints. */
const MemoryGraph = dynamic(() => import("./memory-graph").then((m) => m.MemoryGraph), { ssr: false, loading: () => <ScreenSkeleton rows={3} label="Loading graph" /> });

/** Memory: one graph of rules, playbooks, the signals they read and the cases that taught them, all as of one moment. */
export function Memory() {
  const r = useRules();
  return <Gate r={r} title="Memory">{(rules) => <MemoryView rules={rules} />}</Gate>;
}

/** The graph alone, fed by `GET /v1/memory/graph` in live mode so nothing from the future can appear. */
function GraphView({ onOpen }: { onOpen: (kind: "rule" | "case", id: string) => void }) {
  const g = useMemoryGraph();
  return (
    <Gate r={g} title="Memory graph">
      {(graph) =>
        graph.nodes.length ? (
          <MemoryGraph onOpen={onOpen} graph={graph} timeline={!isLive} asOf={graph.asOf} note={graph.truncated ? `The newest ${GRAPH_CASE_LIMIT} cases, plus any older one a rule still cites. Every case stays in Cases and Check-backs.` : undefined} />
        ) : (
          <div className="grid flex-1 place-items-center rounded-[10px] border border-ln bg-surface px-6 py-12 text-center">
            <div>
              <p className="h">No rules yet. Record a few cases and run check-backs.</p>
              <p className="text-sub">Each recorded case adds a dot, and a rule appears once its evidence settles.</p>
            </div>
          </div>
        )
      }
    </Gate>
  );
}

/** The page is the graph: it starts under the toolbar and takes the whole height, so nothing pushes it down. */
function MemoryView({ rules }: { rules: Rule[] }) {
  const { openPanel } = useConsole();
  const hygiene = memoryHygiene(rules);

  return (
    // Bleed into the shell's padding so the graph is the view, not a card inside it.
    <div className="-mx-8 -mt-6 -mb-8 flex h-[calc(100%+56px)] min-h-[480px] min-w-0 flex-col max-[640px]:-mx-3 max-[640px]:-mt-4 max-[640px]:-mb-4 max-[640px]:h-[calc(100%+32px)]">
      <GraphView onOpen={(kind, id) => openPanel(kind, id)} />
      <div className="mx-auto w-full max-w-[1200px] px-8 pt-6 max-[640px]:px-3">
        <HygieneNotice hygiene={hygiene} onOpen={(id) => openPanel("rule", id)} />
      </div>
    </div>
  );
}

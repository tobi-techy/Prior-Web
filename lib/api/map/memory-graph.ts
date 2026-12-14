import { isoToDay } from "@/lib/as-of";
import { factLabel } from "./common";
import { MemoryGraphSchema, type ApiMemoryGraph, type ApiMemoryGraphNode } from "../schemas";
import type { GEdge, GNode, GNodeType } from "@/lib/data/graph";

export const parseMemoryGraph = (json: unknown) => MemoryGraphSchema.parse(json);

export interface MemoryGraphData {
  nodes: GNode[];
  edges: GEdge[];
  counts: { rules: number; cases: number; outcomes: number };
  /** True when the API left older cases out of the picture. */
  truncated: boolean;
  /** The cutoff the API drew at, so a stale answer cannot be mistaken for now. */
  asOf: string;
}

/** The API's node types, in the console's own vocabulary; a signal is drawn as a hub. */
const TYPE: Record<ApiMemoryGraphNode["type"], GNodeType> = { signal: "hub", rule: "rule", playbook: "playbook", case: "case", outcome: "outcome" };

/**
 * The memory graph the API drew: one node per signal, rule, evidence case and settled outcome that
 * existed at its as_of, with the edges that connect them. Nothing here adds, drops or re-sorts what
 * the server decided was visible; the day a node became knowable is read from its known_at so the
 * scrubber can fade what a rewind would hide.
 */
export function mapMemoryGraph(raw: ApiMemoryGraph): MemoryGraphData {
  const slots = new Map<string, number>();
  const nodes: GNode[] = raw.nodes.map((n) => {
    const type = TYPE[n.type];
    if (type === "hub" && n.hub && !slots.has(n.hub)) slots.set(n.hub, (slots.size % 5) + 1);
    return {
      id: n.id,
      type,
      label: type === "hub" && n.hub ? factLabel(n.hub) : n.label,
      plain: n.plain,
      dev: n.dev,
      day: type === "hub" ? -1 : isoToDay(n.known_at),
      evidence: n.evidence,
      state: n.state,
      hub: n.hub ?? undefined,
      slot: n.hub ? slots.get(n.hub) : undefined,
      scope: n.scope,
      knownAt: n.known_at,
      refId: n.type === "outcome" ? n.id.replace(/^outcome:/, "") : undefined,
      open: n.open,
    };
  });
  const known = new Set(nodes.map((n) => n.id));
  return {
    nodes,
    // An edge to a node the picture left out would draw a line to nowhere; there is none to draw.
    edges: raw.edges.filter((e) => known.has(e.a) && known.has(e.b)).map((e) => ({ a: e.a, b: e.b, kind: e.kind })),
    counts: raw.counts,
    truncated: raw.truncated,
    asOf: raw.as_of,
  };
}

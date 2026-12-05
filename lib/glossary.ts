/** One-line definitions for the console's jargon, shown by <Term>. Written for people who don't trade or code. */
export const GLOSSARY = {
  excess: "How much better or worse the coin did than simply holding SOL over the same time. +10% means it beat SOL by 10 points.",
  horizon: "How long Prior waits after a decision before it judges it: 1 hour, 6 hours, 24 hours or 7 days.",
  "as-of": "Shows memory exactly as it was at that moment. Anything learned later is hidden, so you see what Prior knew then.",
  holdout: "Trades Prior kept aside and never learned from, used to test a rule on cases it has not seen.",
  fdr: "False discovery rate. The chance this rule looks good by luck. Under 5% is strong evidence; over 20% is weak.",
  "check-back": "Prior returns to every decision after its horizon, including trades it refused, and scores it against SOL.",
  benchmark: "What the money would have done in SOL instead. Every decision is scored against it.",
  lookahead: "A check that the decision only used information available at that moment, with nothing from the future leaking in.",
  confidence: "The range the rule's real effect most likely sits in, from its settled cases. A range above zero means it helps.",
  "kill switch": "Prior pauses the rule on its own if its 30-day result versus SOL drops below zero after 10 fires.",
  margin: "How far the value was from the rule's limit. A small margin means the decision was close.",
  scope: "Personal rules learn from your agent only. Network rules learn from every agent that opted in.",
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;

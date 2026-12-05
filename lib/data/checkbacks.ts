import type { CheckBack } from "@/lib/types";

export const CHECKBACKS: CheckBack[] = [
  { id: "cb_41a2", coin: "bome", token: "BOME", decision: "Skip", caseId: "case_b0e1", horizon: "24h", progress: 97, due: "in 38m", status: "Checking back", result: null },
  { id: "cb_6c19", coin: "goat", token: "GOAT", decision: "Buy", caseId: "case_6c19e0", horizon: "7d", progress: 28, due: "in 5d 4h", status: "Checking back", result: null },
  { id: "cb_7d02", coin: "fartcoin", token: "FARTCOIN", decision: "Buy", caseId: "case_7d02", horizon: "1h", progress: 100, due: "Overdue 12m", status: "Overdue", result: null },
  { id: "cb_2a91", coin: "pnut", token: "PNUT", decision: "Buy", caseId: "case_c58a02", horizon: "24h", progress: 100, due: "2 Dec 09:40", status: "Settled", result: "+4.8%" },
  { id: "cb_e3c7", coin: "wif", token: "WIF", decision: "Skip", caseId: "case_e3c7b9", horizon: "24h", progress: 100, due: "2 Dec 08:58", status: "Settled", result: "+31%" },
];

export const CHECKBACK_STATS = [
  { label: "Pending", value: "3", note: "next in 38m" },
  { label: "Settled 24h", value: "14", note: "9 trades, 5 skips" },
  { label: "Skips re-checked", value: "5", note: "4 right, 1 runner missed" },
  { label: "Overdue", value: "1", note: "price source retrying" },
];

import type { Metadata } from "next";
import { AgentReady } from "@/components/auth/agent-ready";

export const metadata: Metadata = { title: "Launch scout" };

export default function AgentReadyPage() {
  return <AgentReady />;
}

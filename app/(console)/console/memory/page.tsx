import type { Metadata } from "next";
import { Memory } from "@/components/console/memory";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Memory" };

export default function MemoryPage() {
  return (
    <ServerScreen keys={[key.rules("")]}>
      <Memory />
    </ServerScreen>
  );
}

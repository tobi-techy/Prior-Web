import type { Metadata } from "next";
import { Usage } from "@/components/console/usage";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Usage" };

export default function UsagePage() {
  return (
    <ServerScreen keys={[key.keys(), key.health()]}>
      <Usage />
    </ServerScreen>
  );
}

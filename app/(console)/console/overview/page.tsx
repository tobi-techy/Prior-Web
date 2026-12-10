import type { Metadata } from "next";
import { Overview } from "@/components/console/overview";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Overview" };

export default function OverviewPage() {
  return (
    <ServerScreen keys={[key.overview("7d", ""), key.evalLatest("")]}>
      <Overview />
    </ServerScreen>
  );
}

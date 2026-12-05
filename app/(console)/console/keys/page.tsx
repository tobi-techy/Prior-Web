import type { Metadata } from "next";
import { ApiKeys } from "@/components/console/api-keys";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "API keys" };

export default function KeysPage() {
  return (
    <ServerScreen keys={[key.keys()]}>
      <ApiKeys />
    </ServerScreen>
  );
}

import type { Metadata } from "next";
import { Settings } from "@/components/console/settings";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <ServerScreen keys={[key.whoami()]}>
      <Settings />
    </ServerScreen>
  );
}

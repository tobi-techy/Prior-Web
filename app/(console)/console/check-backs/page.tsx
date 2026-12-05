import type { Metadata } from "next";
import { CheckBacks } from "@/components/console/check-backs";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Check-backs" };

export default function CheckBacksPage() {
  return (
    <ServerScreen keys={[key.checkbacks("pending", ""), key.checkbacks("settled", ""), key.whoami()]}>
      <CheckBacks />
    </ServerScreen>
  );
}

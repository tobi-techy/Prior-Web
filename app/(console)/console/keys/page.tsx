import type { Metadata } from "next";
import { ApiKeys } from "@/components/console/api-keys";
import { GuestKeys } from "@/components/console/guest-keys";
import { ServerScreen } from "@/components/data/prefetch";
import { readGuest } from "@/lib/auth/guest";
import { isMultiAuth } from "@/lib/auth/mode";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "API keys" };

export default async function KeysPage() {
  // A guest's keys are hidden from the API's own list, so this page reads nothing for them.
  if (isMultiAuth() && (await readGuest())) return <GuestKeys />;
  return (
    <ServerScreen keys={[key.keys()]}>
      <ApiKeys />
    </ServerScreen>
  );
}

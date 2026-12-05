import type { Metadata } from "next";
import { Cases } from "@/components/console/cases";
import { ServerScreen } from "@/components/data/prefetch";
import { DEFAULT_CASE_SORT, key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  return (
    <ServerScreen keys={[key.casesPage(DEFAULT_CASE_SORT, "", "", ""), key.whoami()]}>
      <Cases />
    </ServerScreen>
  );
}

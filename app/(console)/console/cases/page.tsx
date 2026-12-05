import type { Metadata } from "next";
import { Cases } from "@/components/console/cases";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  return (
    <ServerScreen keys={[key.cases("")]}>
      <Cases />
    </ServerScreen>
  );
}

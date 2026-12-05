import type { Metadata } from "next";
import { Subjects } from "@/components/console/subjects";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export const metadata: Metadata = { title: "Subjects" };

export default function SubjectsPage() {
  return (
    <ServerScreen keys={[key.subjects("")]}>
      <Subjects />
    </ServerScreen>
  );
}

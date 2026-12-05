import { Overview } from "@/components/console/overview";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export default function OverviewPage() {
  return (
    <ServerScreen keys={[key.overview("7d", "")]}>
      <Overview />
    </ServerScreen>
  );
}

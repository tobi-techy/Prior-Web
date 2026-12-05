import { Evals } from "@/components/console/evals";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export default function EvalsPage() {
  return (
    <ServerScreen keys={[key.evalLatest("")]}>
      <Evals />
    </ServerScreen>
  );
}

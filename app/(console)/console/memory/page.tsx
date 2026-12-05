import { Memory } from "@/components/console/memory";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export default function MemoryPage() {
  return (
    <ServerScreen keys={[key.rules("")]}>
      <Memory />
    </ServerScreen>
  );
}

import { Settings } from "@/components/console/settings";
import { ServerScreen } from "@/components/data/prefetch";
import { key } from "@/lib/api/resources";

export default function Page() {
  return (
    <ServerScreen keys={[key.whoami()]}>
      <Settings />
    </ServerScreen>
  );
}

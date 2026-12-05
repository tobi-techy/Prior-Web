"use client";

import { Tabs } from "@/components/ui/tabs";
import { useViewMode, type ViewMode } from "@/lib/view-mode";

/** Plain / Developer switch. Shared across the console and remembered on this device. */
export function ViewModeToggle({ size }: { size?: "sm" }) {
  const { mode, setMode } = useViewMode();
  return (
    <Tabs<ViewMode>
      label="Who is reading"
      variant="sans"
      size={size}
      value={mode}
      onChange={setMode}
      items={[
        { id: "plain", label: "Plain view" },
        { id: "dev", label: "Developer view" },
      ]}
    />
  );
}

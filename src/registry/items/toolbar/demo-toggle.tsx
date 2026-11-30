"use client";

import { BellRing, Pin } from "lucide-react";
import { Toggle } from "@/components/miyuki-ui/toolbar";

export default function ToolbarToggleDemo() {
  return (
    <div className="flex flex-col items-center gap-5">
      {(["sm", "md", "lg"] as const).map((size) => (
        <div key={size} className="flex flex-wrap items-center justify-center gap-3">
          <Toggle size={size} aria-label="Pin route" icon={<Pin />} />
          <Toggle size={size} icon={<BellRing />} defaultSelected>
            Snow alerts
          </Toggle>
          <Toggle size={size}>Metric units</Toggle>
        </div>
      ))}
    </div>
  );
}

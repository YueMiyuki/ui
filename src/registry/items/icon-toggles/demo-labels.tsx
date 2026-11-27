"use client";

import { IconToggle } from "@/components/miyuki-ui/icon-toggles";

export default function IconTogglesLabels() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <IconToggle icon="bookmark" aria-label="Save route" defaultSelected>
        Save route
      </IconToggle>
      <IconToggle icon="bell" aria-label="Snowfall alerts">
        Snowfall alerts
      </IconToggle>
      <IconToggle icon="eye" aria-label="Show contours" size="lg" defaultSelected>
        Show contours
      </IconToggle>
    </div>
  );
}

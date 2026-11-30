"use client";

import { GripVertical, MapPin } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { CornerDock } from "@/components/miyuki-ui/corner-dock";
import { topo } from "@/registry/lib/art";

export default function CornerDockHandleDemo() {
  const [marks, setMarks] = useState(2);

  return (
    <div className="relative size-full overflow-hidden">
      <img
        src={topo("kiso-trail", { width: 1440, height: 720 })}
        alt=""
        className="pointer-events-none absolute inset-0 size-full object-cover opacity-70"
      />
      <CornerDock aria-label="Magome to Tsumago" handle="[data-grip]" defaultCorner="top-left" className="w-64">
        <div data-grip="" className="flex h-10 items-center gap-1.5 border-b border-border ps-2 pe-3">
          <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium">Magome to Tsumago</span>
        </div>
        <div className="p-4">
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-muted-foreground [text-box:trim-start_cap_alphabetic]">Distance</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">7.8 km</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground [text-box:trim-start_cap_alphabetic]">Climb</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">412 m</dd>
            </div>
          </dl>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Button size="sm" variant="secondary" iconStart={<MapPin />} onPress={() => setMarks((n) => n + 1)}>
              Mark this spot
            </Button>
            <span aria-live="polite" className="text-xs text-muted-foreground tabular-nums">
              {marks} marked
            </span>
          </div>
        </div>
      </CornerDock>
    </div>
  );
}

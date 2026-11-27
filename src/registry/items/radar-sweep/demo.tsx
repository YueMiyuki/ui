"use client";

import { useState } from "react";
import { type RadarBlip, RadarSweep } from "@/components/miyuki-ui/radar-sweep";
import { cn } from "@/lib/utils";

const RANGE = 6;

const boats: (RadarBlip & { note?: string })[] = [
  { id: "hokusei", label: "Hokusei Maru", angle: 32, distance: 0.62 },
  { id: "shiokaze", label: "Shiokaze", angle: 78, distance: 0.38 },
  { id: "kitami", label: "Kitami Maru No. 8", angle: 141, distance: 0.81 },
  { id: "pilot", label: "Otaru pilot boat", angle: 198, distance: 0.24 },
  { id: "asahi", label: "Asahi Maru", angle: 247, distance: 0.55, tone: "warning", note: "Drifting" },
  { id: "tomari", label: "Tomari Maru", angle: 296, distance: 0.71 },
  { id: "kamui", label: "Kamui", angle: 335, distance: 0.9 },
];

const bearing = (deg: number) => String(Math.round(deg)).padStart(3, "0");

export default function RadarSweepDemo() {
  const [active, setActive] = useState<string | null>(null);
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-8 sm:flex-row sm:items-center sm:justify-center sm:gap-12">
      <RadarSweep
        blips={boats}
        size={300}
        activeBlip={active}
        onActiveBlipChange={setActive}
        aria-label="Vessels near Otaru harbour"
      />
      <div className="w-full max-w-72">
        <div className="mb-3 px-3">
          <p className="text-sm font-semibold">Otaru harbour</p>
          <p className="text-[13px] text-muted-foreground">
            {boats.length} vessels within {RANGE} nm
          </p>
        </div>
        <ul className="flex flex-col">
          {boats.map((boat) => (
            <li
              key={boat.id}
              onPointerEnter={() => setActive(boat.id)}
              onPointerLeave={() => setActive((id) => (id === boat.id ? null : id))}
              className={cn(
                "flex items-start gap-3 rounded-lg px-3 py-1.5 transition-colors duration-150",
                active === boat.id && "bg-accent",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-1.5 size-1.5 shrink-0 rounded-full",
                  boat.tone === "warning" ? "bg-warning" : "bg-brand",
                )}
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{boat.label}</span>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  Bearing {bearing(boat.angle)}° · {(boat.distance * RANGE).toFixed(1)} nm
                  {boat.note ? <span className="text-warning-strong"> · {boat.note}</span> : null}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

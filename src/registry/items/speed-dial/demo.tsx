"use client";

import { MapPinPlus, Ruler, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { SpeedDial, SpeedDialAction } from "@/components/miyuki-ui/speed-dial";
import { topo } from "@/registry/lib/art";

const ROUTE = "M70 300C120 262 150 270 196 232C240 196 262 214 310 170C352 132 392 150 436 112C470 84 506 92 540 66";
const STOPS = [
  [70, 300],
  [196, 232],
  [310, 170],
  [436, 112],
  [540, 66],
];

export default function SpeedDialDemo() {
  const [note, setNote] = useState("Open the round button in the corner for route tools.");
  const [route, setRoute] = useState(true);

  return (
    <div className="flex w-full max-w-[680px] flex-col gap-3">
      <div className="relative h-[360px] overflow-clip rounded-2xl border border-border bg-muted">
        <img
          src={topo("kiso-komagatake", { width: 1360, height: 720 })}
          alt=""
          className="pointer-events-none absolute inset-0 size-full object-cover opacity-90 dark:opacity-45"
        />
        <svg
          viewBox="0 0 680 360"
          preserveAspectRatio="xMinYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full text-brand transition-opacity duration-300"
          style={{ opacity: route ? 1 : 0 }}
        >
          <path d={ROUTE} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
          {STOPS.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={5} className="fill-card" stroke="currentColor" strokeWidth={2.5} />
          ))}
        </svg>
        <div className="absolute top-4 left-4 flex flex-col gap-0.5 rounded-lg bg-card/90 px-3 py-2 shadow-sm">
          <span className="text-sm font-medium text-foreground">Kiso-Komagatake ridge</span>
          <span className="text-[13px] text-muted-foreground">11.2 km, 1,140 m of climbing</span>
        </div>
        <SpeedDial
          aria-label="Route tools"
          arc={[90, 180]}
          radius={104}
          labels="always"
          className="absolute right-5 bottom-5"
        >
          <SpeedDialAction
            icon={<MapPinPlus />}
            label="Add waypoint"
            onAction={() => {
              setRoute(true);
              setNote("Added a waypoint at Hōken hut, 2,750 m.");
            }}
          />
          <SpeedDialAction
            icon={<Ruler />}
            label="Measure"
            onAction={() => setNote("Measured 3.4 km from the ropeway to the summit.")}
          />
          <SpeedDialAction
            icon={<Share2 />}
            label="Share route"
            onAction={() => setNote("Copied a link to the Kiso-Komagatake ridge route.")}
          />
          <SpeedDialAction
            icon={<Trash2 />}
            label="Clear route"
            tone="destructive"
            onAction={() => {
              setRoute(false);
              setNote("Cleared the route and its five waypoints.");
            }}
          />
        </SpeedDial>
      </div>
      <p aria-live="polite" className="px-1 text-[13px] text-muted-foreground">
        {note}
      </p>
    </div>
  );
}

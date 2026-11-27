"use client";

import {
  CoinLoader,
  DominoLoader,
  DropsLoader,
  JellyLoader,
  PebbleLoader,
  StringLoader,
} from "@/components/miyuki-ui/physics-loaders";

const items = [
  { name: "Drops", node: <DropsLoader size={32} label="Loading the rain gauge" /> },
  { name: "Dominoes", node: <DominoLoader size={32} label="Updating the timetable" /> },
  { name: "Jelly", node: <JellyLoader size={32} label="Loading the menu" /> },
  { name: "Coin", node: <CoinLoader size={32} label="Processing the fare" /> },
  { name: "Pebble", node: <PebbleLoader size={32} label="Loading river levels" /> },
  { name: "String", node: <StringLoader size={32} label="Tuning the forecast" /> },
];

export default function PhysicsLoadersDemo() {
  return (
    <div className="grid w-full max-w-lg grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
      {items.map(({ name, node }) => (
        <div key={name} className="flex flex-col items-center gap-3">
          <div className="grid h-10 place-items-center">{node}</div>
          <span className="text-xs text-muted-foreground">{name}</span>
        </div>
      ))}
    </div>
  );
}

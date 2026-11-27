"use client";

import { EffectSwitch, type EffectSwitchSize } from "@/components/miyuki-ui/switch-collection";

const sizes: EffectSwitchSize[] = ["sm", "md", "lg"];

const rows = [
  { effect: "tide", labels: ["Kettle", "Bath", "Onsen pool"] },
  { effect: "rocker", labels: ["Desk lamp", "Porch light", "Floodlight"] },
] as const;

export default function SwitchCollectionSizes() {
  return (
    <div className="grid w-full max-w-[560px] gap-8">
      {rows.map((row) => (
        <div key={row.effect} className="flex flex-wrap items-center gap-x-10 gap-y-5">
          {sizes.map((size, i) => (
            <EffectSwitch key={size} effect={row.effect} size={size} defaultSelected={i === 1}>
              {row.labels[i]}
            </EffectSwitch>
          ))}
        </div>
      ))}
    </div>
  );
}

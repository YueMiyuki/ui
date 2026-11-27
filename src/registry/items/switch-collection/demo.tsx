"use client";

import { EffectSwitch, type SwitchEffect } from "@/components/miyuki-ui/switch-collection";

const settings: { effect: SwitchEffect; label: string; description: string; on?: boolean }[] = [
  {
    effect: "rocker",
    label: "Heated boot room",
    description: "Warms the drying racks from 16:00 until the last guest is back.",
    on: true,
  },
  {
    effect: "ink",
    label: "Avalanche alerts",
    description: "Bulletins from the Hakuba patrol as soon as they are issued.",
  },
  {
    effect: "tide",
    label: "Cedar bath",
    description: "Fills the tank at 17:00 so the bath is hot after the last lift.",
    on: true,
  },
  { effect: "bolt", label: "Night latch", description: "Bolts the ski room at 22:00. Your door code still opens it." },
  {
    effect: "bead",
    label: "Dinner headcount",
    description: "Counts you in for the 18:30 sitting on each night of your stay.",
  },
  {
    effect: "blossom",
    label: "Quiet hours",
    description: "The bunk room dims at 21:30 and the hall bell stays silent.",
    on: true,
  },
];

export default function SwitchCollectionDemo() {
  return (
    <div className="w-full max-w-[520px] rounded-xl border border-border bg-card shadow-sm">
      <h3 className="border-b border-border px-5 py-2.5 text-[15px] font-semibold text-foreground">
        Hakuba ridge hut, your stay
      </h3>
      <div className="flex flex-col divide-y divide-border px-5">
        {settings.map((s) => (
          <EffectSwitch
            key={s.effect}
            effect={s.effect}
            labelPosition="start"
            defaultSelected={s.on}
            description={s.description}
            className="gap-x-6 py-2"
          >
            {s.label}
          </EffectSwitch>
        ))}
      </div>
    </div>
  );
}

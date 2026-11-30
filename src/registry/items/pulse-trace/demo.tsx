"use client";

import { useState } from "react";
import { PulseTrace } from "@/components/miyuki-ui/pulse-trace";
import { Segment, SegmentedControl } from "@/components/miyuki-ui/segmented-control";

const modes = {
  resting: {
    title: "Resting heart rate",
    bpm: 58,
    stats: [
      { name: "Lowest", value: 52 },
      { name: "Average", value: 58 },
      { name: "Highest", value: 66 },
    ],
  },
  climb: {
    title: "Heart rate on the climb",
    bpm: 142,
    stats: [
      { name: "Lowest", value: 121 },
      { name: "Average", value: 138 },
      { name: "Highest", value: 156 },
    ],
  },
};

type Mode = keyof typeof modes;

export default function PulseTraceDemo() {
  const [mode, setMode] = useState<Mode>("resting");
  const current = modes[mode];
  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="[text-box:trim-start_cap_alphabetic]">
          <p className="text-sm font-semibold">{current.title}</p>
          <p className="text-[13px] text-muted-foreground">Aiko Tanaka · Hakuba ski tour</p>
        </div>
        <SegmentedControl
          size="sm"
          aria-label="Reading"
          selectedKeys={[mode]}
          onSelectionChange={(keys) => {
            const next = [...keys][0];
            if (next) setMode(next as Mode);
          }}
        >
          <Segment id="resting">Resting</Segment>
          <Segment id="climb">On the climb</Segment>
        </SegmentedControl>
      </div>
      <PulseTrace bpm={current.bpm} width={248} height={64} label={current.title} className="mt-6" />
      <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-border pt-4">
        {current.stats.map((stat) => (
          <div key={stat.name} className="[text-box:trim-both_cap_alphabetic]">
            <dt className="text-[13px] text-muted-foreground">{stat.name}</dt>
            <dd className="text-sm font-medium tabular-nums">{stat.value} bpm</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

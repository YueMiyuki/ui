"use client";

import { useState } from "react";
import { Segment, SegmentedControl } from "@/components/miyuki-ui/segmented-control";
import { Stat } from "@/components/miyuki-ui/stat";

const periods = {
  day: {
    value: "4,812",
    delta: 8.2,
    deltaLabel: "vs last Saturday",
    trend: [120, 410, 560, 520, 470, 430, 480, 520, 460, 380, 300, 210],
  },
  week: {
    value: "27,406",
    delta: -3.1,
    deltaLabel: "vs last week",
    trend: [3120, 2980, 3410, 3760, 3540, 4620, 5100, 4870, 4410, 4100, 3980, 4812],
  },
  season: {
    value: "214,950",
    delta: 0,
    deltaLabel: "level with last season",
    trend: [8200, 11400, 15800, 21300, 24900, 26200, 27100, 26800, 27900, 27406, 26100, 24400],
  },
};

type Period = keyof typeof periods;

export default function StatSingleDemo() {
  const [period, setPeriod] = useState<Period>("day");
  const data = periods[period];

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-4">
      <SegmentedControl
        aria-label="Period"
        selectedKeys={[period]}
        onSelectionChange={(keys) => {
          const next = [...keys][0];
          if (next) setPeriod(next as Period);
        }}
      >
        <Segment id="day">Today</Segment>
        <Segment id="week">This week</Segment>
        <Segment id="season">Season</Segment>
      </SegmentedControl>
      <Stat
        className="w-full"
        label="Gondola riders"
        value={data.value}
        delta={data.delta}
        deltaLabel={data.deltaLabel}
        hint="Happo-one gondola, Hakuba"
        trend={data.trend}
      />
    </div>
  );
}

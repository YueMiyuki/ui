"use client";

import { useState } from "react";
import { ElasticSlider } from "@/components/miyuki-ui/elastic-slider";

export default function ElasticSliderDemo() {
  const [fan, setFan] = useState(45);
  const [heat, setHeat] = useState(62);
  const hours = Math.max(1, Math.round(9 - (fan / 100) * 4 - (heat / 100) * 3));

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-sm [text-box:trim-both_cap_alphabetic]">
      <p className="text-sm font-medium">Drying room</p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">Boots and gloves from the afternoon tour</p>
      <div className="mt-5 flex flex-col gap-5">
        <ElasticSlider label="Fan" value={fan} onChange={setFan} />
        <ElasticSlider
          label="Heat"
          variant="bar"
          value={heat}
          onChange={setHeat}
          formatOptions={{ style: "unit", unit: "percent" }}
        />
      </div>
      <p className="mt-5 text-[13px] text-muted-foreground tabular-nums">Dry in about {hours} hours</p>
    </div>
  );
}

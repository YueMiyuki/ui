"use client";

import { Lightbulb, Volume2 } from "lucide-react";
import { ElasticSlider } from "@/components/miyuki-ui/elastic-slider";

export default function ElasticSliderVerticalDemo() {
  return (
    <div className="flex items-end gap-10">
      <div className="flex flex-col items-center gap-3">
        <ElasticSlider aria-label="Volume" orientation="vertical" variant="bar" defaultValue={40} showValue={false} />
        <Volume2 aria-hidden="true" className="size-4 text-muted-foreground" />
      </div>
      <div className="flex flex-col items-center gap-3">
        <ElasticSlider
          aria-label="Reading lamp"
          orientation="vertical"
          variant="bar"
          defaultValue={75}
          showValue={false}
        />
        <Lightbulb aria-hidden="true" className="size-4 text-muted-foreground" />
      </div>
      <ElasticSlider aria-label="Altitude alarm" orientation="vertical" defaultValue={30} ticks={10} />
    </div>
  );
}

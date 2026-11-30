"use client";

import { Badge } from "@/components/miyuki-ui/badge";
import { ShowMore } from "@/components/miyuki-ui/collapsible";

export default function ShowMoreDemo() {
  return (
    <article className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-medium [text-box:trim-both_cap_alphabetic]">Hakuba Valley</h3>
          <p className="mt-2.5 text-[13px] text-muted-foreground [text-box:trim-both_cap_alphabetic]">
            Issued 06:30, Friday 14 February
          </p>
        </div>
        <Badge tone="warning" dot className="-mt-1.5">
          Considerable
        </Badge>
      </div>
      <ShowMore className="mt-5 text-sm leading-6 text-muted-foreground">
        <p>
          Danger is considerable above 1,800 m and moderate below. Between 40 and 60 cm of new snow fell on Tuesday and
          Wednesday over a firm crust, and strong north-west winds have loaded east and south-east slopes near the
          ridges. Natural slab avalanches up to size 2 were seen on Happo-one and Goryu yesterday afternoon. Slides
          triggered by skiers are likely on steep, wind-loaded slopes, most of all where the new snow sits on the crust.
          Below the treeline the snowpack is bonding well, but expect small loose-snow slides in steep gullies once the
          sun comes out. Travel one at a time on slopes steeper than 30 degrees, and read the evening update before you
          plan tomorrow.
        </p>
      </ShowMore>
    </article>
  );
}

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "react-aria-components";
import { PageDots } from "@/components/miyuki-ui/page-dots";

const towns = [
  { name: "Niekawa", note: "The first post town on the Kiso road, 2 km from the pass" },
  { name: "Narai", note: "A kilometre of lacquer shops and lodging houses" },
  { name: "Yabuhara", note: "Comb makers at the foot of the Torii pass" },
  { name: "Miyanokoshi", note: "A quiet stop beside the Kiso river" },
  { name: "Fukushima", note: "The old checkpoint and the magistrate's house" },
  { name: "Agematsu", note: "Timber yards and the Nezame gorge" },
  { name: "Suhara", note: "Water troughs cut from single logs" },
  { name: "Nojiri", note: "The long village that bends with the valley" },
  { name: "Midono", note: "A short climb from the station at Nagiso" },
  { name: "Tsumago", note: "Lattice fronts kept as they were in 1830" },
  { name: "Magome", note: "Stone-paved slope with a view of Mount Ena" },
];

const arrow =
  "grid size-8 shrink-0 cursor-default place-items-center rounded-full text-muted-foreground outline-none transition-[scale,background-color,color] duration-150 data-[hovered]:bg-accent data-[hovered]:text-foreground data-[pressed]:scale-[0.96] data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring data-[disabled]:opacity-40";

export default function PageDotsTowns() {
  const [index, setIndex] = useState(4);
  const town = towns[index];

  return (
    <div className="flex w-full max-w-[380px] flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex min-h-[64px] flex-col gap-1" aria-live="polite">
        <span className="text-xs text-muted-foreground [text-box:trim-start_cap_alphabetic]">
          Post town {index + 1} of {towns.length}
        </span>
        <span className="text-base font-semibold text-foreground">{town.name}</span>
        <span className="text-[13px] text-muted-foreground">{town.note}</span>
      </div>
      <div className="flex items-center justify-between">
        <Button
          aria-label="Previous town"
          className={arrow}
          isDisabled={index === 0}
          onPress={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        <PageDots
          count={towns.length}
          value={index}
          onChange={setIndex}
          aria-label="Post towns"
          itemLabel={(i) => towns[i].name}
          compact
        />
        <Button
          aria-label="Next town"
          className={arrow}
          isDisabled={index === towns.length - 1}
          onPress={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

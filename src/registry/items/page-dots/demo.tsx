"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "react-aria-components";
import { PageDots } from "@/components/miyuki-ui/page-dots";
import { landscape } from "@/registry/lib/art";

const views = [
  { place: "Otaru", note: "Canal warehouses at first light", mood: "dawn" },
  { place: "Hakuba", note: "The north ridge after a clear night", mood: "snow" },
  { place: "Nozawa", note: "Steam over the village baths", mood: "day" },
  { place: "Shirakawa", note: "Thatched roofs under fresh snow", mood: "dusk" },
  { place: "Aomori", note: "The bay on a still evening", mood: "night" },
  { place: "Lake Tōya", note: "Light over the crater lake", mood: "aurora" },
  { place: "Niseko", note: "Powder on the lower slopes", mood: "snow" },
] as const;

const arrow =
  "grid size-8 shrink-0 cursor-default place-items-center rounded-full border border-border-strong bg-card text-foreground shadow-xs outline-none transition-[scale,background-color] duration-150 data-[hovered]:bg-accent data-[pressed]:scale-[0.96] data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring data-[disabled]:opacity-40";

export default function PageDotsDemo() {
  const [index, setIndex] = useState(0);
  const view = views[index];

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-4">
      <div className="overflow-hidden rounded-xl border border-border bg-muted shadow-sm">
        <div
          className="flex transition-transform duration-500 ease-settle motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {views.map((v, i) => (
            <img
              key={v.place}
              src={landscape(60 + i, { width: 840, height: 520, mood: v.mood })}
              alt={`${v.place}: ${v.note}`}
              aria-hidden={i !== index}
              className="aspect-[21/13] w-full shrink-0 object-cover"
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-0.5 px-1" aria-live="polite">
        <span className="text-sm font-medium text-foreground">{view.place}</span>
        <span className="text-[13px] text-muted-foreground">{view.note}</span>
      </div>
      <div className="flex items-center justify-between px-1">
        <Button
          aria-label="Previous picture"
          className={arrow}
          isDisabled={index === 0}
          onPress={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        <PageDots
          count={views.length}
          value={index}
          onChange={setIndex}
          aria-label="Pictures"
          itemLabel={(i) => views[i].place}
        />
        <Button
          aria-label="Next picture"
          className={arrow}
          isDisabled={index === views.length - 1}
          onPress={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

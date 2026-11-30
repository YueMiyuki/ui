"use client";

import { ScrollArea } from "@/components/miyuki-ui/scroll-area";
import { places } from "@/registry/lib/data";

export default function ScrollAreaHorizontalDemo() {
  return (
    <ScrollArea orientation="horizontal" aria-label="Places on the northern lines" className="w-full max-w-[720px]">
      <ul className="flex gap-3 pb-5">
        {places.map((place) => (
          <li key={place.name} className="w-48 shrink-0">
            <img
              src={place.image}
              alt=""
              width={192}
              height={136}
              draggable={false}
              className="aspect-[48/34] w-full rounded-lg object-cover"
            />
            <p className="mt-2.5 text-sm font-medium">{place.name}</p>
            <p className="text-[13px] text-muted-foreground">{place.region}</p>
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

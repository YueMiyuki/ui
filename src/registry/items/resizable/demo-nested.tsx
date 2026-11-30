"use client";

import { useState } from "react";
import { ResizableGroup, ResizableHandle, ResizablePanel } from "@/components/miyuki-ui/resizable";
import { ScrollArea } from "@/components/miyuki-ui/scroll-area";
import { cn } from "@/lib/utils";
import { places } from "@/registry/lib/data";

export default function ResizableNestedDemo() {
  const [chosen, setChosen] = useState(0);
  const place = places[chosen];

  return (
    <div className="relative size-full">
      <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-8">
        <div className="size-full max-w-[880px] overflow-clip rounded-xl border border-border bg-card shadow-sm">
          <ResizableGroup>
            <ResizablePanel defaultSize={30} minSize={20} maxSize={45}>
              <ScrollArea aria-label="Places" className="h-full">
                <ul className="@container flex flex-col p-2">
                  {places.map((p, i) => (
                    <li key={p.name}>
                      <button
                        type="button"
                        onClick={() => setChosen(i)}
                        aria-current={chosen === i || undefined}
                        className={cn(
                          "flex h-9 w-full items-center justify-between gap-3 rounded-md px-3 text-sm outline-none transition-colors duration-150",
                          "hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
                          chosen === i && "bg-brand-soft hover:bg-brand-soft",
                        )}
                      >
                        <span className="min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap">{p.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground @max-[180px]:hidden">{p.region}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={70} minSize={40}>
              <ResizableGroup direction="vertical">
                <ResizablePanel defaultSize={62} minSize={25}>
                  <img src={place.image} alt={place.name} draggable={false} className="size-full object-cover" />
                </ResizablePanel>
                <ResizableHandle withGrip />
                <ResizablePanel defaultSize={38} minSize={22}>
                  <ScrollArea aria-label={place.name} className="h-full">
                    <div className="p-5 [text-box:trim-both_cap_alphabetic]">
                      <h3 className="text-base font-semibold tracking-tight">{place.name}</h3>
                      <p className="mt-1 text-[13px] text-muted-foreground">{place.region}</p>
                      <p className="mt-3 max-w-prose text-sm leading-6 text-foreground/90">{place.blurb}</p>
                    </div>
                  </ScrollArea>
                </ResizablePanel>
              </ResizableGroup>
            </ResizablePanel>
          </ResizableGroup>
        </div>
      </div>
    </div>
  );
}

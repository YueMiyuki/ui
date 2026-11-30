"use client";

import { ScrollArea } from "@/components/miyuki-ui/scroll-area";
import { cn } from "@/lib/utils";

const stops = [
  ["Oshamambe", "6:02", true],
  ["Nakanosawa", "6:11"],
  ["Kuromatsunai", "6:24"],
  ["Neppu", "6:33"],
  ["Mena", "6:41"],
  ["Rankoshi", "6:52"],
  ["Konbu", "7:04"],
  ["Niseko", "7:15", true],
  ["Hirafu", "7:23"],
  ["Kutchan", "7:31", true],
  ["Kozawa", "7:47"],
  ["Ginzan", "7:58"],
  ["Niki", "8:10"],
  ["Yoichi", "8:16", true],
  ["Ranshima", "8:24"],
  ["Shioya", "8:31"],
  ["Minami-Otaru", "8:37"],
  ["Otaru", "8:41", true],
  ["Otaru-Chikkō", "8:45"],
  ["Asari", "8:50"],
  ["Zenibako", "8:56"],
  ["Hoshimi", "9:00"],
  ["Hoshioki", "9:04"],
  ["Inaho", "9:07"],
  ["Teine", "9:11"],
  ["Inazumi-Kōen", "9:14"],
  ["Hassamu", "9:17"],
  ["Hassamu-Chūō", "9:20"],
  ["Kotoni", "9:24"],
  ["Sōen", "9:28"],
  ["Sapporo", "9:32", true],
  ["Naebo", "9:36"],
  ["Shiroishi", "9:40"],
  ["Atsubetsu", "9:44"],
  ["Shinrin-Kōen", "9:48"],
  ["Ōasa", "9:52"],
  ["Nopporo", "9:56"],
  ["Takasago", "10:00"],
  ["Ebetsu", "10:03", true],
  ["Toyohoro", "10:09"],
] as const;

export default function ScrollAreaDemo() {
  return (
    <div className="flex h-[280px] w-full max-w-[340px] flex-col rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border p-4">
        <p className="text-sm font-medium [text-box:trim-start_cap_alphabetic]">Hakodate Main Line</p>
        <p className="mt-1 text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">
          Local 2940D, Oshamambe to Toyohoro
        </p>
      </div>
      <ScrollArea aria-label="Stops on the Hakodate Main Line" className="min-h-0 flex-1 rounded-b-xl">
        <ol className="py-2">
          {stops.map(([name, time, major], i) => (
            <li key={name} className="flex h-9 items-center gap-3 px-4">
              <span className="w-10 text-end text-[13px] text-muted-foreground tabular-nums">{time}</span>
              <span aria-hidden="true" className="relative flex h-full w-3 items-center justify-center">
                <span
                  className={cn(
                    "absolute w-0.5 bg-border",
                    i === 0 ? "top-1/2 bottom-0" : i === stops.length - 1 ? "top-0 bottom-1/2" : "inset-y-0",
                  )}
                />
                <span
                  className={cn(
                    "relative rounded-full",
                    major ? "size-3 border-2 border-brand bg-card" : "size-1.5 bg-border-strong",
                  )}
                />
              </span>
              <span className={cn("text-sm", major ? "font-medium" : "text-foreground/90")}>{name}</span>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </div>
  );
}

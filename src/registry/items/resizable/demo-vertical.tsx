"use client";

import { ResizableGroup, ResizableHandle, ResizablePanel } from "@/components/miyuki-ui/resizable";
import { ScrollArea } from "@/components/miyuki-ui/scroll-area";

const code = [
  'import { readings } from "./stations";',
  "",
  "export function freshSnow(station: string, hours = 24) {",
  "  const recent = readings[station].filter((r) => r.age < hours);",
  "  const total = recent.reduce((sum, r) => sum + r.depth, 0);",
  "  return Math.round(total * 10) / 10;",
  "}",
  "",
  'for (const station of ["hakuba", "nozawa", "niseko"]) {',
  '  console.log(station, freshSnow(station), "cm");',
  "}",
];

const output = [
  ["$ node snow.ts", "text-muted-foreground"],
  ["hakuba 38.5 cm", ""],
  ["nozawa 41 cm", ""],
  ["niseko 27.5 cm", ""],
  ["Read 1,284 observations from 37 stations in 212 ms", "text-success-strong"],
] as const;

export default function ResizableVerticalDemo() {
  return (
    <div className="relative size-full">
      <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-8">
        <div className="size-full max-w-[760px] overflow-clip rounded-xl border border-border bg-card shadow-sm">
          <ResizableGroup direction="vertical">
            <ResizablePanel defaultSize={60} minSize={30} className="flex flex-col">
              <div className="flex h-10 shrink-0 items-center border-b border-border px-4 font-mono text-[13px]">
                snow.ts
              </div>
              <ScrollArea orientation="both" aria-label="snow.ts" className="min-h-0 flex-1">
                <pre className="py-3 font-mono text-[13px] leading-6">
                  {code.map((line, i) => (
                    <div key={`${i}-${line}`} className="flex pe-6">
                      <span className="w-12 shrink-0 pe-4 text-end text-muted-foreground/70 select-none">{i + 1}</span>
                      <span>{line || " "}</span>
                    </div>
                  ))}
                </pre>
              </ScrollArea>
            </ResizablePanel>
            <ResizableHandle withGrip />
            <ResizablePanel
              defaultSize={40}
              minSize={20}
              collapsible
              collapsedSize={10}
              className="flex flex-col bg-muted/40"
            >
              <div className="flex h-10 shrink-0 items-center gap-2 px-4 text-[13px] font-medium">
                Console
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              </div>
              <ScrollArea aria-label="Console output" className="min-h-0 flex-1">
                <div className="px-4 pb-3 font-mono text-[13px] leading-6">
                  {output.map(([line, tone]) => (
                    <p key={line} className={tone}>
                      {line}
                    </p>
                  ))}
                </div>
              </ScrollArea>
            </ResizablePanel>
          </ResizableGroup>
        </div>
      </div>
    </div>
  );
}

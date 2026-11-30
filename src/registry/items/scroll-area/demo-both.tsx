"use client";

import { ScrollArea } from "@/components/miyuki-ui/scroll-area";
import { cn } from "@/lib/utils";

const stations = [
  ["Otaru", 0, 0],
  ["Otaru-Chikkō", 4, 4],
  ["Asari", 9, null],
  ["Zenibako", 15, null],
  ["Hoshimi", 19, null],
  ["Hoshioki", 23, null],
  ["Inaho", 26, null],
  ["Teine", 30, 21],
  ["Inazumi-Kōen", 33, null],
  ["Hassamu", 36, null],
  ["Hassamu-Chūō", 39, null],
  ["Kotoni", 43, 28],
  ["Sōen", 47, null],
  ["Sapporo", 51, 33],
] as const;

const trains = [
  ["2921M", "Local", 372],
  ["3804M", "Rapid", 391],
  ["2923M", "Local", 405],
  ["3806M", "Rapid", 421],
  ["2925M", "Local", 434],
  ["2927M", "Local", 450],
  ["3808M", "Rapid", 466],
  ["2929M", "Local", 481],
  ["2931M", "Local", 499],
  ["3810M", "Rapid", 516],
  ["2933M", "Local", 535],
  ["3812M", "Rapid", 552],
] as const;

function clock(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

export default function ScrollAreaBothDemo() {
  return (
    <ScrollArea
      orientation="both"
      fade={false}
      aria-label="Otaru to Sapporo, weekday mornings"
      className="h-[340px] w-full max-w-[720px] rounded-xl border border-border bg-card shadow-sm"
    >
      <table className="border-separate border-spacing-0 text-sm tabular-nums">
        <thead>
          <tr>
            <th className="sticky top-0 left-0 z-20 h-14 w-36 border-b border-e border-border bg-card px-4 text-start text-[13px] font-medium text-muted-foreground">
              Station
            </th>
            {trains.map(([number, kind]) => (
              <th
                key={number}
                className="sticky top-0 z-10 h-14 min-w-[76px] border-b border-border bg-card px-3 text-start align-middle font-normal"
              >
                <span className="block text-[13px] font-medium">{number}</span>
                <span className={cn("block text-xs", kind === "Rapid" ? "text-brand-strong" : "text-muted-foreground")}>
                  {kind}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stations.map(([name, local, rapid]) => (
            <tr key={name}>
              <th
                scope="row"
                className={cn(
                  "sticky left-0 z-10 h-9 border-e border-border bg-card px-4 text-start font-normal whitespace-nowrap",
                  rapid !== null && "font-medium",
                )}
              >
                {name}
              </th>
              {trains.map(([number, kind, start]) => {
                const offset = kind === "Rapid" ? rapid : local;
                return (
                  <td
                    key={number}
                    className={cn("h-9 px-3", offset === null ? "text-muted-foreground/60" : "text-foreground")}
                  >
                    {offset === null ? "–" : clock(start + offset)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollArea>
  );
}

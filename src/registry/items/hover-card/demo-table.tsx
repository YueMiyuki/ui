"use client";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/miyuki-ui/hover-card";
import { cn } from "@/lib/utils";

const danger = {
  1: { label: "Low", tone: "bg-success-soft text-success-strong" },
  2: { label: "Moderate", tone: "bg-warning-soft text-warning-strong" },
  3: { label: "Considerable", tone: "bg-destructive-soft text-destructive-strong" },
} as const;

const resorts = [
  {
    name: "Niseko",
    region: "Hokkaido",
    base: 245,
    fresh: 22,
    lifts: [36, 38],
    temp: -9,
    sky: "Heavy snow",
    wind: "NW 24 km/h",
    freezing: "Valley floor",
    level: 3,
    updated: "06:30",
  },
  {
    name: "Hakuba",
    region: "Nagano",
    base: 190,
    fresh: 14,
    lifts: [41, 46],
    temp: -6,
    sky: "Light snow",
    wind: "W 18 km/h",
    freezing: "900 m",
    level: 2,
    updated: "06:40",
  },
  {
    name: "Nozawa",
    region: "Nagano",
    base: 160,
    fresh: 9,
    lifts: [19, 21],
    temp: -4,
    sky: "Cloudy",
    wind: "SW 9 km/h",
    freezing: "1,100 m",
    level: 2,
    updated: "06:15",
  },
  {
    name: "Kiso",
    region: "Nagano",
    base: 85,
    fresh: 3,
    lifts: [5, 7],
    temp: -2,
    sky: "Clearing",
    wind: "S 6 km/h",
    freezing: "1,400 m",
    level: 1,
    updated: "06:05",
  },
] as const;

const degrees = (t: number) => `${t < 0 ? "−" : ""}${Math.abs(t)}°`;

const cell =
  "border-t border-border px-3 py-3 whitespace-nowrap first:ps-4 last:pe-4 [text-box:trim-both_cap_alphabetic]";
const head =
  "h-10 bg-[color-mix(in_oklab,var(--muted)_60%,var(--card))] px-3 text-[13px] font-medium whitespace-nowrap text-muted-foreground first:ps-4 last:pe-4";

export default function HoverCardTableDemo() {
  return (
    <div className="w-full max-w-lg">
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full border-separate border-spacing-0 text-sm text-foreground tabular-nums">
          <caption className="sr-only">Snow report, Monday 30 November</caption>
          <thead>
            <tr>
              <th scope="col" className={cn(head, "text-start")}>
                Resort
              </th>
              <th scope="col" className={cn(head, "hidden text-end sm:table-cell")}>
                Base
              </th>
              <th scope="col" className={cn(head, "text-end")}>
                New snow
              </th>
              <th scope="col" className={cn(head, "text-end")}>
                Lifts open
              </th>
            </tr>
          </thead>
          <tbody>
            {resorts.map((resort) => (
              <tr key={resort.name}>
                <th scope="row" className={cn(cell, "text-start font-normal")}>
                  <HoverCard placement="right">
                    <HoverCardTrigger className="w-full text-start">{resort.name}</HoverCardTrigger>
                    <HoverCardContent arrow aria-label={`Conditions at ${resort.name}`}>
                      <div className="w-56">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm leading-5 font-medium text-foreground [text-box:trim-start_cap_alphabetic]">
                              {resort.name}
                            </p>
                            <p className="text-[13px] leading-5 text-muted-foreground">
                              {resort.region}, {resort.sky.toLowerCase()}
                            </p>
                          </div>
                          <p className="text-2xl leading-8 font-semibold tracking-tight text-foreground tabular-nums [text-box:trim-start_cap_alphabetic]">
                            {degrees(resort.temp)}
                          </p>
                        </div>
                        <dl className="mt-4 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 text-[13px] leading-5">
                          <dt className="text-muted-foreground">Wind</dt>
                          <dd className="text-end text-foreground tabular-nums">{resort.wind}</dd>
                          <dt className="text-muted-foreground">Freezing level</dt>
                          <dd className="text-end text-foreground tabular-nums">{resort.freezing}</dd>
                          <dt className="text-muted-foreground">Avalanche danger</dt>
                          <dd className="text-end">
                            <span
                              className={cn(
                                "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium tabular-nums",
                                danger[resort.level].tone,
                              )}
                            >
                              {resort.level} {danger[resort.level].label}
                            </span>
                          </dd>
                        </dl>
                        <p className="mt-3 border-t border-border pt-3 text-xs leading-4 text-muted-foreground tabular-nums [text-box:trim-both_cap_alphabetic]">
                          Patrol report, {resort.updated}
                        </p>
                      </div>
                    </HoverCardContent>
                  </HoverCard>
                </th>
                <td className={cn(cell, "hidden text-end sm:table-cell")}>{resort.base} cm</td>
                <td className={cn(cell, "text-end")}>{resort.fresh} cm</td>
                <td className={cn(cell, "text-end")}>
                  {resort.lifts[0]} of {resort.lifts[1]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

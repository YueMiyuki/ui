"use client";

import { SkimReadout, SkimTarget } from "@/components/miyuki-ui/skim-readout";

const months = [
  ["January", 196, 24, 31, -3.4],
  ["February", 172, 21, 27, -2.9],
  ["March", 141, 15, 22, 0.8],
  ["April", 98, 4, 19, 7.1],
  ["May", 112, 0, 24, 12.6],
  ["June", 160, 0, 38, 17],
  ["July", 214, 0, 52, 20.8],
  ["August", 168, 0, 41, 21.6],
  ["September", 189, 0, 47, 17.4],
  ["October", 131, 1, 29, 10.9],
  ["November", 104, 9, 18, 4.6],
  ["December", 178, 20, 26, -0.9],
] as const;

const TOP = 250;
const degrees = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}°`;

export default function SkimReadoutChartDemo() {
  return (
    <figure className="w-full max-w-2xl">
      <figcaption>
        <div className="font-medium text-foreground text-sm">Hakuba precipitation, 2025</div>
        <div className="mt-0.5 text-[13px] text-muted-foreground">
          Monthly total in millimetres, rain and snow melted
        </div>
      </figcaption>
      <div className="relative mt-6 h-56 pl-9">
        {[0, 100, 200].map((v) => (
          <div
            key={v}
            aria-hidden="true"
            className="absolute inset-x-0 flex translate-y-1/2 items-center gap-2"
            style={{ bottom: `${(v / TOP) * 100}%` }}
          >
            <span className="w-7 text-right text-[11px] text-muted-foreground tabular-nums">{v}</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        ))}
        <SkimReadout cardWidth={232} className="flex h-full">
          {months.map(([name, total, snow, wettest, mean]) => (
            <SkimTarget
              key={name}
              brief={{ name, figure: `${total} mm` }}
              detail={
                <dl className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    ["Snow days", String(snow)],
                    ["Wettest day", `${wettest} mm`],
                    ["Mean", degrees(mean)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[11px] text-primary-foreground/60">{label}</dt>
                      <dd className="font-medium text-[13px] tabular-nums [text-box:trim-end_cap_alphabetic]">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              }
              className="group/bar flex flex-1 flex-col justify-end rounded-md px-[5px]"
            >
              <div
                className="rounded-t-[4px] bg-[color-mix(in_oklab,var(--chart-1)_55%,var(--background))] transition-colors duration-150 group-data-[skim]/bar:bg-chart-1"
                style={{ height: `${(total / TOP) * 100}%` }}
              />
            </SkimTarget>
          ))}
        </SkimReadout>
      </div>
      <div aria-hidden="true" className="mt-2 flex pl-9 text-[11px] text-muted-foreground">
        {months.map(([name]) => (
          <span key={name} className="flex-1 text-center">
            <span className="sm:hidden">{name[0]}</span>
            <span className="max-sm:hidden">{name.slice(0, 3)}</span>
          </span>
        ))}
      </div>
    </figure>
  );
}

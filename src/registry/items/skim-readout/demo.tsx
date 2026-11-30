"use client";

import { SkimReadout, SkimTarget } from "@/components/miyuki-ui/skim-readout";
import { places } from "@/registry/lib/data";

const report: Record<string, { fresh: number; line: string; depth: number; low: number; wind: number }> = {
  Otaru: { fresh: 12, line: "Steady flakes over the canal all afternoon.", depth: 86, low: -6, wind: 14 },
  Hakuba: { fresh: 38, line: "Deep powder in all three valleys by first lift.", depth: 212, low: -11, wind: 22 },
  Nozawa: { fresh: 27, line: "Wet in the village, dry and light above the gondola.", depth: 164, low: -8, wind: 9 },
  Shirakawa: { fresh: 19, line: "Roofs cleared at dawn and white again by noon.", depth: 141, low: -7, wind: 6 },
  Aomori: { fresh: 31, line: "Snow off the bay all night, drifts on the coast road.", depth: 173, low: -9, wind: 27 },
  "Lake Tōya": { fresh: 6, line: "A dusting on the shore and mist on open water.", depth: 48, low: -5, wind: 11 },
  Niseko: { fresh: 44, line: "Light, dry snow and hardly any wind on the ridge.", depth: 238, low: -13, wind: 8 },
  Kiso: { fresh: 9, line: "Fine snow along the old post road since dawn.", depth: 62, low: -6, wind: 12 },
};

export default function SkimReadoutDemo() {
  return (
    <SkimReadout defaultTarget={1} className="grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
      {places
        .filter((p) => p.name in report)
        .map((place) => {
          const r = report[place.name];
          return (
            <SkimTarget
              key={place.name}
              brief={{ name: place.name, figure: `${r.fresh} cm` }}
              detail={
                <>
                  <p className="text-[13px] text-primary-foreground/70 leading-snug">{r.line}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2">
                    {[
                      ["Depth", `${r.depth} cm`],
                      ["Low", `−${Math.abs(r.low)}°`],
                      ["Wind", `${r.wind} km/h`],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[11px] text-primary-foreground/60">{label}</dt>
                        <dd className="font-medium text-[13px] tabular-nums [text-box:trim-end_cap_alphabetic]">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              }
              className="overflow-clip rounded-xl"
            >
              <img src={place.image} alt={place.name} className="aspect-[4/3] w-full object-cover" draggable={false} />
            </SkimTarget>
          );
        })}
    </SkimReadout>
  );
}

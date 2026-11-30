"use client";

import { ThemeToggle } from "@/components/miyuki-ui/theme-toggle";
import { landscape } from "@/registry/lib/art";

const readings = [
  { name: "New snow", value: "24 cm" },
  { name: "Summit base", value: "212 cm" },
  { name: "Lifts running", value: "17 of 19" },
];

export default function ThemeToggleDemo() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border ps-5 pe-2.5">
        <span className="text-sm font-semibold">Shirouma Weather</span>
        <ThemeToggle />
      </header>
      <main className="mx-auto grid w-full max-w-4xl flex-1 content-center gap-8 px-5 py-8 sm:grid-cols-[1fr_15rem]">
        <div>
          <p className="text-[13px] text-muted-foreground [text-box:trim-start_cap_alphabetic]">
            Hakuba, Thursday 6:40
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight font-semibold tracking-[-0.02em] text-balance">
            Fresh snow above the gondola
          </h1>
          <p className="mt-3 max-w-prose text-sm text-muted-foreground">
            Twenty-four centimetres fell overnight above 1,400 metres. The wind eases by noon, and the upper lifts open
            at 9:30 once patrol has cleared the ridge.
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            {readings.map((reading) => (
              <div key={reading.name} className="rounded-xl bg-muted p-3 [text-box:trim-both_cap_alphabetic] sm:p-4">
                <dt className="text-xs text-muted-foreground">{reading.name}</dt>
                <dd className="mt-2 text-lg font-semibold tabular-nums sm:text-xl">{reading.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[4/5]">
          <img
            src={landscape("shirouma", { width: 480, height: 600, mood: "snow" })}
            alt="Snow on the ridge above the valley in daylight"
            className="size-full object-cover dark:hidden"
          />
          <img
            src={landscape("shirouma", { width: 480, height: 600, mood: "night" })}
            alt="The same ridge under a night sky"
            className="hidden size-full object-cover dark:block"
          />
        </div>
      </main>
    </div>
  );
}

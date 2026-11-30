"use client";

import { ThemeToggle, type ThemeTransition } from "@/components/miyuki-ui/theme-toggle";
import { landscape } from "@/registry/lib/art";

const transitions: [ThemeTransition, string][] = [
  ["circle", "Circle"],
  ["ripple", "Ripple"],
  ["bloom", "Bloom"],
  ["wipe-left", "Wipe left"],
  ["wipe-right", "Wipe right"],
  ["wipe-up", "Wipe up"],
  ["wipe-down", "Wipe down"],
  ["diagonal", "Diagonal"],
  ["split", "Split"],
  ["fade", "Fade"],
  ["zoom", "Zoom"],
  ["flip", "Flip"],
  ["tide", "Tide"],
  ["flurry", "Flurry"],
];

export default function ThemeToggleGallery() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border px-5">
        <span className="text-sm font-semibold">Shirouma Weather</span>
        <span className="text-[13px] text-muted-foreground">Settings</span>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-8">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] [text-box:trim-start_cap_alphabetic]">
          Night mode
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Choose how the forecast turns dark after sunset. Each one switches the page now.
        </p>
        <div
          role="group"
          aria-label="Switch theme"
          className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2"
        >
          {transitions.map(([transition, name]) => (
            <ThemeToggle key={transition} variant="secondary" size="sm" transition={transition}>
              {name}
            </ThemeToggle>
          ))}
        </div>
        <div className="mt-8 aspect-[5/1] overflow-hidden rounded-2xl">
          <img
            src={landscape("happo-one", { width: 1200, height: 240, mood: "snow" })}
            alt="Snow on the ridges above Hakuba in daylight"
            className="size-full object-cover dark:hidden"
          />
          <img
            src={landscape("happo-one", { width: 1200, height: 240, mood: "night" })}
            alt="The same ridges under a night sky"
            className="hidden size-full object-cover dark:block"
          />
        </div>
      </main>
    </div>
  );
}

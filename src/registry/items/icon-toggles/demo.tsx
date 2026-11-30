"use client";

import { useState } from "react";
import { Toolbar } from "react-aria-components";
import { IconToggle, type ToggleIcon } from "@/components/miyuki-ui/icon-toggles";
import { landscape } from "@/registry/lib/art";

const actions: { icon: ToggleIcon; label: string; on: string; off: string; start?: boolean }[] = [
  { icon: "bookmark", label: "Save", on: "Saved to your trips.", off: "Removed from your trips." },
  {
    icon: "bell",
    label: "Notify me",
    on: "You will hear when the trail report changes.",
    off: "Notifications off for this report.",
    start: true,
  },
  { icon: "pin", label: "Pin to top", on: "Pinned to the top of the Hakuba board.", off: "Unpinned." },
  { icon: "padlock", label: "Lock comments", on: "Comments are locked.", off: "Comments are open again." },
  {
    icon: "eye",
    label: "Show on map",
    on: "The route is shown on the map.",
    off: "The route is hidden from the map.",
    start: true,
  },
  { icon: "speaker", label: "Sound", on: "Trail audio on.", off: "Trail audio muted.", start: true },
];

export default function IconTogglesDemo() {
  const [last, setLast] = useState("Updated by the Happo patrol at 07:40.");

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <img
          src={landscape(41, { width: 880, height: 300, mood: "snow" })}
          alt=""
          className="h-[150px] w-full object-cover"
        />
        <div className="flex flex-col gap-1.5 p-5">
          <h3 className="text-[15px] font-semibold text-foreground [text-box:trim-start_cap_alphabetic]">
            Kurobishi ridge, north face
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground [text-box:trim-end_cap_alphabetic]">
            Firm crust above 1,800 m with 14 cm of new snow on the lee slopes. The upper traverse is open; take the
            lower trail back if the wind picks up after noon.
          </p>
        </div>
        <Toolbar aria-label="Trail report" className="flex items-center gap-1.5 border-t border-border px-4 py-3">
          {actions.map((a) => (
            <IconToggle
              key={a.icon}
              icon={a.icon}
              aria-label={a.label}
              defaultSelected={a.start}
              onChange={(on) => setLast(on ? a.on : a.off)}
              className={a.icon === "speaker" ? "ms-auto" : undefined}
            />
          ))}
        </Toolbar>
      </article>
      <p aria-live="polite" className="px-1 text-[13px] text-muted-foreground">
        {last}
      </p>
    </div>
  );
}

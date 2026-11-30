"use client";

import { CornerDock } from "@/components/miyuki-ui/corner-dock";
import { landscape } from "@/registry/lib/art";

export default function CornerDockDemo() {
  return (
    <div className="relative size-full overflow-hidden">
      <img
        src={landscape("niseko-valley", { width: 1440, height: 720, mood: "day" })}
        alt="A snowy valley below a cone-shaped mountain"
        className="absolute inset-0 size-full object-cover dark:hidden"
      />
      <img
        src={landscape("niseko-valley", { width: 1440, height: 720, mood: "night" })}
        alt="A snowy valley below a cone-shaped mountain at night"
        className="absolute inset-0 hidden size-full object-cover dark:block"
      />
      <p className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-background/85 px-2.5 py-1 text-[13px] text-foreground shadow-sm">
        Throw the webcam toward any corner.
      </p>
      <CornerDock aria-label="Hut webcam, Niseko" className="w-60 p-2">
        <div className="flex items-center gap-3">
          <img
            src={landscape("niseko-hut-cam", { width: 240, height: 180, mood: "snow" })}
            alt=""
            draggable={false}
            className="h-12 w-16 shrink-0 rounded-md object-cover"
          />
          <div className="min-w-0 pe-1">
            <p className="overflow-x-clip text-ellipsis whitespace-nowrap text-sm font-medium">Hut webcam, Niseko</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              <span className="relative flex size-1.5">
                <span className="absolute inset-0 rounded-full bg-success opacity-60 animate-[miyuki-corner-dock-live_2.4s_ease-out_infinite] motion-reduce:animate-none" />
                <span className="relative size-1.5 rounded-full bg-success" />
              </span>
              <span>Live, −9° and light snow</span>
            </p>
          </div>
        </div>
      </CornerDock>
      <style href="miyuki-corner-dock-demo" precedence="miyuki">{`
        @keyframes miyuki-corner-dock-live { 0% { transform: scale(1); opacity: 0.6; } 70%, 100% { transform: scale(3); opacity: 0; } }
      `}</style>
    </div>
  );
}

"use client";

import { MagnetDots } from "@/components/miyuki-ui/magnet-dots";

export default function MagnetDotsDemo() {
  return (
    <MagnetDots className="size-full">
      <div className="relative flex size-full flex-col items-center justify-center px-6 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(34%_26%_at_50%_50%,var(--background)_30%,transparent)]"
        />
        <h2 className="relative max-w-[16ch] font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-5xl">
          Every trail leans north
        </h2>
        <p className="relative mt-4 max-w-[42ch] text-base text-pretty text-muted-foreground">
          Live conditions for 214 routes across the northern Alps, refreshed every ten minutes.
        </p>
      </div>
    </MagnetDots>
  );
}

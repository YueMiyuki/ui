"use client";

import { Button } from "@/components/miyuki-ui/button";
import { LinkButton } from "@/components/miyuki-ui/link-button";
import { ShakeReveal } from "@/components/miyuki-ui/shake-reveal";
import { Slider } from "@/components/miyuki-ui/slider";
import { Switch } from "@/components/miyuki-ui/switch";

export default function ShakeRevealDemo() {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <ShakeReveal className="w-full">
        <div className="rounded-2xl border border-border bg-card shadow-sm">
          <div className="px-5 pt-5 pb-4 [text-box:trim-start_cap_alphabetic]">
            <h3 className="text-base font-semibold text-foreground">Station alerts</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              What the Hakuba weather station tells you, and when.
            </p>
          </div>
          <div className="flex flex-col gap-5 px-5 pb-5">
            <Switch defaultSelected description="When the road to the upper lifts starts to ice over.">
              Frost warnings
            </Switch>
            <Switch description="Overnight snowfall at 06:00, before the first lift.">Morning snow report</Switch>
            <Slider
              label="Wind alert above"
              defaultValue={42}
              maxValue={90}
              formatOptions={{ style: "unit", unit: "kilometer-per-hour" }}
            />
          </div>
          <div className="flex items-center gap-2 border-t border-border px-5 py-3.5">
            <LinkButton href="#stations" size="sm">
              All stations
            </LinkButton>
            <Button variant="ghost" size="sm" className="ms-auto">
              Cancel
            </Button>
            <Button size="sm">Save changes</Button>
          </div>
        </div>
      </ShakeReveal>
      <p className="text-center text-[13px] text-muted-foreground">
        Shake the pointer, or hold Alt, to see everything you can press.
      </p>
    </div>
  );
}

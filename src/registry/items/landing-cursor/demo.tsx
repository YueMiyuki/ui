"use client";

import { Bookmark, Printer, Share } from "lucide-react";
import { Button } from "@/components/miyuki-ui/button";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { LandingCursor } from "@/components/miyuki-ui/landing-cursor";
import { LinkButton } from "@/components/miyuki-ui/link-button";
import { Switch } from "@/components/miyuki-ui/switch";

const links = [
  { label: "Itinerary", href: "#itinerary" },
  { label: "Tickets", href: "#tickets" },
  { label: "Lodging", href: "#lodging" },
  { label: "Weather", href: "#weather" },
];

export default function LandingCursorDemo() {
  return (
    <LandingCursor className="grid size-full place-items-center px-5">
      <div className="my-8 flex w-full max-w-[34rem] flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-balance font-semibold text-foreground text-lg leading-snug tracking-tight">
              Hakuba, 12 to 15 February
            </h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Three nights at Wadano, with two days on the lifts.
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <IconButton variant="ghost" aria-label="Share trip">
              <Share />
            </IconButton>
            <IconButton variant="ghost" aria-label="Save trip">
              <Bookmark />
            </IconButton>
            <IconButton variant="ghost" aria-label="Print tickets">
              <Printer />
            </IconButton>
          </div>
        </div>
        <nav aria-label="Trip" className="flex flex-wrap gap-x-6 gap-y-3">
          {links.map((link) => (
            <LinkButton key={link.href} href={link.href}>
              {link.label}
            </LinkButton>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="min-w-0">
            <p className="font-medium text-foreground text-sm [text-box:trim-start_cap_alphabetic]">
              Limited express Azusa 5
            </p>
            <p className="mt-1.5 text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">
              Shinjuku 07:30, Hakuba 11:12. Car 9, seat 4A.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm">
              Change seat
            </Button>
            <Button size="sm">Check in</Button>
          </div>
        </div>
        <Switch defaultSelected description="A note at 06:00 when more than 10 cm has fallen overnight.">
          Snow alerts
        </Switch>
        <p className="text-[13px] text-muted-foreground">Move across the panel, then settle on something.</p>
      </div>
    </LandingCursor>
  );
}

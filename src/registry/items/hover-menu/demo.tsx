"use client";

import { BookOpen, CalendarDays, Map as MapIcon, Mountain, Snowflake, TrainFront, Waves } from "lucide-react";
import { useState } from "react";
import {
  HoverMenu,
  HoverMenuContent,
  type HoverMenuEdgeEvent,
  HoverMenuItem,
  HoverMenuLabel,
  HoverMenuSeparator,
  HoverMenuSub,
  HoverMenuSubContent,
  HoverMenuSubTrigger,
  HoverMenuTrigger,
} from "@/components/miyuki-ui/hover-menu";
import { Switch } from "@/components/miyuki-ui/switch";

const count = new Intl.NumberFormat("en");

function describe(event: HoverMenuEdgeEvent) {
  const ms = Math.round(event.elapsed);
  if (event.type === "hold") {
    const speed = count.format(Math.round(event.speed / 10) * 10);
    return `Left at ${speed} px/s. Holding ${Math.round(event.reach)} px of room round the menu.`;
  }
  if (event.type === "return") return `Came back after ${ms} ms. The menu never closed.`;
  return ms < 1 ? "Left for good. Closed at once." : `Kept going. Closed ${ms} ms after leaving.`;
}

export default function HoverMenuDemo() {
  const [room, setRoom] = useState(true);
  const [note, setNote] = useState("Open a menu, overshoot its edge and come back. Then leave and keep going.");
  const onEdge = (event: HoverMenuEdgeEvent) => setNote(describe(event));

  return (
    <div className="flex h-[400px] w-full max-w-xl flex-col justify-between">
      <nav
        aria-label="Kitaguni"
        className="flex items-center gap-1 rounded-xl border border-border bg-card p-1.5 shadow-sm"
      >
        <span className="px-2.5 text-sm font-semibold tracking-tight">Kitaguni</span>
        <HoverMenu showReach={room} onEdge={onEdge}>
          <HoverMenuTrigger>Trips</HoverMenuTrigger>
          <HoverMenuContent>
            <HoverMenuItem icon={<Snowflake />} description="Seven days in Niseko, lifts included">
              Powder week
            </HoverMenuItem>
            <HoverMenuItem icon={<Waves />} description="Four baths round Lake Tōya by bus">
              Onsen circuit
            </HoverMenuItem>
            <HoverMenuItem icon={<TrainFront />} description="Matsumoto to Hakuba on the local line">
              Rail and ridge
            </HoverMenuItem>
            <HoverMenuSeparator />
            <HoverMenuItem hint="24">All trips</HoverMenuItem>
          </HoverMenuContent>
        </HoverMenu>
        <HoverMenu showReach={room} onEdge={onEdge}>
          <HoverMenuTrigger>Huts</HoverMenuTrigger>
          <HoverMenuContent>
            <HoverMenuLabel>Staying</HoverMenuLabel>
            <HoverMenuItem icon={<MapIcon />} description="38 huts with beds tonight">
              Find a hut
            </HoverMenuItem>
            <HoverMenuSub>
              <HoverMenuSubTrigger icon={<Mountain />} description="Four ranges, north to south">
                By range
              </HoverMenuSubTrigger>
              <HoverMenuSubContent>
                <HoverMenuItem hint="11">Daisetsuzan</HoverMenuItem>
                <HoverMenuItem hint="14">Northern Alps</HoverMenuItem>
                <HoverMenuItem hint="9">Central Alps</HoverMenuItem>
                <HoverMenuItem hint="4">Yakushima</HoverMenuItem>
              </HoverMenuSubContent>
            </HoverMenuSub>
            <HoverMenuItem icon={<CalendarDays />} description="Two nights at Tsubakuro in February">
              My bookings
            </HoverMenuItem>
            <HoverMenuItem icon={<BookOpen />} description="Quiet hours, boots and meals">
              House rules
            </HoverMenuItem>
          </HoverMenuContent>
        </HoverMenu>
        <a
          href="#journal"
          className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground/80 outline-none transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          Journal
        </a>
      </nav>
      <div className="flex flex-col gap-3">
        <p aria-live="polite" className="min-h-10 text-[13px] leading-5 text-muted-foreground tabular-nums">
          {note}
        </p>
        <Switch isSelected={room} onChange={setRoom} description="A wash of water marks how far the pointer may stray.">
          Show the room it holds
        </Switch>
      </div>
    </div>
  );
}

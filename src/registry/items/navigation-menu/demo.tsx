"use client";

import { Bath, Footprints, House, MountainSnow, Sailboat, Snowflake, Tent, TrainFront } from "lucide-react";
import { buttonStyles } from "@/components/miyuki-ui/button";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink } from "@/components/miyuki-ui/navigation-menu";
import { cn } from "@/lib/utils";
import { landscape } from "@/registry/lib/art";

const stays = [
  { title: "Ryokan", description: "Inns with hot spring baths and dinner served in your room.", icon: <Bath /> },
  { title: "Mountain huts", description: "Bunks above the tree line on the Hakuba ridge.", icon: <Tent /> },
  { title: "Townhouses", description: "Restored merchant houses in Otaru, let whole.", icon: <House /> },
  { title: "Ski lodges", description: "Rooms by the lifts in Niseko and Nozawa.", icon: <Snowflake /> },
];

const journeys = [
  { title: "By rail", description: "Slow trains and sleeper berths across the north.", icon: <TrainFront /> },
  { title: "On foot", description: "The old Kiso road, from one post town to the next.", icon: <Footprints /> },
  { title: "By ferry", description: "Crossings to Yakushima and round Lake Tōya.", icon: <Sailboat /> },
];

const slug = (title: string) => `#${title.toLowerCase().replace(/\s+/g, "-")}`;

const columns = "grid w-[35rem] max-w-full grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-0.5";

export default function NavigationMenuDemo() {
  return (
    <div className="flex size-full flex-col">
      <header className="relative z-10 flex h-16 shrink-0 items-center gap-4 border-b border-border px-5">
        <a
          href="#home"
          className="flex shrink-0 items-center gap-2 rounded-lg text-[15px] font-semibold tracking-[-0.01em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
            <MountainSnow className="size-4" aria-hidden="true" />
          </span>
          <span className="max-sm:sr-only">Kitakaze</span>
        </a>
        <NavigationMenu className="flex-1">
          <NavigationMenuItem label="Stays">
            <div className={columns}>
              {stays.map((stay) => (
                <NavigationMenuLink key={stay.title} href={slug(stay.title)} {...stay} />
              ))}
            </div>
          </NavigationMenuItem>
          <NavigationMenuItem label="Journeys">
            <div className={columns}>
              <a
                href="#the-snow-line"
                className="flex flex-col gap-3 rounded-md p-1 outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <img
                  src={landscape("kitakaze-snow-line", { width: 512, height: 256, mood: "snow" })}
                  alt=""
                  className="aspect-[2/1] w-full rounded-[4px] bg-muted object-cover"
                />
                <span className="flex flex-col gap-1 px-2 pb-2">
                  <span className="text-sm leading-5 font-medium text-foreground">The snow line</span>
                  <span className="text-[13px] leading-[18px] text-pretty text-muted-foreground [text-box:trim-end_cap_alphabetic]">
                    Eight days by rail from Aomori to Matsumoto, with four nights in inns.
                  </span>
                </span>
              </a>
              <div className="grid content-start gap-0.5">
                {journeys.map((journey) => (
                  <NavigationMenuLink key={journey.title} href={slug(journey.title)} {...journey} />
                ))}
              </div>
            </div>
          </NavigationMenuItem>
          <NavigationMenuItem label="Rail passes" href="#rail-passes" />
          <NavigationMenuItem label="Journal" href="#journal" />
        </NavigationMenu>
        <a href="#book" className={cn(buttonStyles({ size: "sm" }), "shrink-0")}>
          Book
        </a>
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-6 p-5 sm:p-8">
        <div className="max-w-xl">
          <h1 className="font-display text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance text-foreground [text-box:trim-start_cap_alphabetic]">
            Winter in the north, by rail and on foot
          </h1>
          <p className="mt-2 text-base text-pretty text-muted-foreground">
            Inns, huts and slow trains from Aomori to the Kiso valley.
          </p>
        </div>
        <img
          src={landscape("kitakaze-hero", { width: 1200, height: 400, mood: "dawn" })}
          alt="Dawn over snowy ridges"
          className="min-h-0 w-full flex-1 rounded-2xl bg-muted object-cover"
        />
      </main>
    </div>
  );
}

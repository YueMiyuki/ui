"use client";

import { Button as AriaButton, Heading } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { Popover, PopoverArrow, PopoverTrigger } from "@/components/miyuki-ui/popover";
import { people } from "@/registry/lib/data";

const crew = [
  { person: people[0], note: "Leading the Happō-one ridge tour, 08:30 from the gondola top. Two places left." },
  { person: people[5], note: "On the north bowl until 15:00. Avalanche danger is 2 above 2,000 m." },
  { person: people[2], note: "Next forecast at 12:00. Around 18 cm of new snow expected overnight." },
];

export default function PopoverLandingDemo() {
  return (
    <div className="flex flex-col items-center gap-4 pb-48">
      <div className="text-center">
        <p className="text-sm font-medium text-balance text-foreground">On the hill at Hakuba today</p>
        <p className="text-[13px] text-balance text-muted-foreground">
          Rest the pointer on a face, or press it, for today's plan.
        </p>
      </div>
      <div className="flex -space-x-2">
        {crew.map(({ person, note }) => (
          <PopoverTrigger key={person.handle} openOn="landing">
            <AriaButton
              aria-label={person.name}
              className="relative cursor-default rounded-full ring-2 ring-background outline-none transition-shadow duration-150 ease-settle data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring data-[pressed]:z-10 data-[pressed]:ring-brand"
            >
              <img src={person.avatar} alt="" draggable={false} className="block size-11 rounded-full bg-muted" />
            </AriaButton>
            <Popover className="w-64">
              <PopoverArrow />
              <div className="flex items-center gap-3">
                <img src={person.avatar} alt="" className="size-10 shrink-0 rounded-full bg-muted" />
                <div className="min-w-0">
                  <Heading slot="title" className="truncate text-sm leading-5 font-semibold text-foreground">
                    {person.name}
                  </Heading>
                  <p className="truncate text-[13px] leading-5 text-muted-foreground">{person.role}</p>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-5 text-pretty text-muted-foreground">{note}</p>
              <Button variant="secondary" size="sm" className="mt-3 w-full">
                Message {person.name.split(" ")[0]}
              </Button>
            </Popover>
          </PopoverTrigger>
        ))}
      </div>
    </div>
  );
}

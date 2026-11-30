"use client";

import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/miyuki-ui/hover-card";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";
import { type Person, people } from "@/registry/lib/data";

function Profile({ person, line, followers }: { person: Person; line: string; followers: number }) {
  const [following, setFollowing] = useState(false);
  const count = followers + (following ? 1 : 0);
  return (
    <div className="flex w-64 flex-col gap-3">
      <div className="flex items-center gap-3">
        <img src={person.avatar} alt="" draggable={false} className="size-10 shrink-0 rounded-full bg-muted" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm leading-5 font-medium text-foreground">{person.name}</span>
          <span className="truncate text-[13px] leading-[18px] text-muted-foreground">{person.role}</span>
        </div>
      </div>
      <p className="text-[13px] leading-5 text-pretty text-foreground">{line}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] leading-5 text-muted-foreground tabular-nums">
          {count.toLocaleString("en")} followers
        </span>
        <Button
          size="sm"
          variant={following ? "secondary" : "primary"}
          iconStart={<MorphIcon shapes={morphIcons.plusCheck} shape={following ? "check" : "plus"} />}
          onPress={() => setFollowing((value) => !value)}
        >
          {following ? "Following" : "Follow"}
        </Button>
      </div>
    </div>
  );
}

export default function HoverCardDemo() {
  return (
    <p className="max-w-md text-base leading-7 text-pretty text-foreground">
      The north ridge reopened at 07:40 after a dawn route check by{" "}
      <HoverCard>
        <HoverCardTrigger href="https://kitakaze.example/people/aiko.tanaka">@aiko.tanaka</HoverCardTrigger>
        <HoverCardContent arrow>
          <Profile
            person={people[0]}
            line="Leads the ridge tours out of Hakuba from December to April."
            followers={1284}
          />
        </HoverCardContent>
      </HoverCard>
      . Wind readings for the afternoon came from{" "}
      <HoverCard>
        <HoverCardTrigger href="https://hoshizora.example/people/yunasato">@yunasato</HoverCardTrigger>
        <HoverCardContent arrow>
          <Profile
            person={people[2]}
            line="Writes the 06:00 and 18:00 mountain forecasts for the Northern Alps."
            followers={3906}
          />
        </HoverCardContent>
      </HoverCard>{" "}
      at the summit station.
    </p>
  );
}

"use client";

import { CableCar, Snowflake } from "lucide-react";
import { List, ListItem, ListSection } from "@/components/miyuki-ui/list";
import { people } from "@/registry/lib/data";

const face = (i: number) => (
  <img src={people[i].avatar} alt="" draggable={false} className="size-9 rounded-full bg-muted" />
);

const tile = (Icon: typeof Snowflake) => (
  <span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
    <Icon strokeWidth={1.75} />
  </span>
);

const days = [
  {
    day: "Today",
    events: [
      {
        media: face(5),
        title: "Lars Eriksen closed the north bowl",
        line: "Wind slab on the lee slopes. It reopens after control work.",
        at: "08:40",
      },
      {
        media: face(0),
        title: "Aiko Tanaka checked the ridge route",
        line: "Fixed ropes are in place as far as the second hut.",
        at: "07:35",
      },
      {
        media: tile(Snowflake),
        title: "Forecast for Hakuba",
        line: "18 cm of new snow above 1,400 m by this evening.",
        at: "06:04",
      },
    ],
  },
  {
    day: "Yesterday",
    events: [
      {
        media: tile(CableCar),
        title: "Happō gondola back in service",
        line: "Running every 6 minutes until 16:30.",
        at: "11:20",
      },
      {
        media: face(11),
        title: "Élodie Martin opened February bookings",
        line: "42 of 48 bunks are already taken for the first weekend.",
        at: "09:15",
      },
    ],
  },
];

export default function ListSectionsDemo() {
  return (
    <section className="w-full max-w-lg">
      <List variant="cards" aria-label="Hakuba activity">
        {days.map(({ day, events }) => (
          <ListSection key={day} title={day}>
            {events.map((event) => (
              <ListItem
                key={event.title}
                media={event.media}
                title={event.title}
                description={event.line}
                meta={event.at}
              />
            ))}
          </ListSection>
        ))}
      </List>
    </section>
  );
}

"use client";

import { ArrowLeftRight, MessageSquare, MoreHorizontal, UserMinus } from "lucide-react";
import { useId } from "react";
import { Dropdown, DropdownItem, DropdownMenu, DropdownSeparator } from "@/components/miyuki-ui/dropdown";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { List, ListItem } from "@/components/miyuki-ui/list";
import { people } from "@/registry/lib/data";

const crew = [
  { person: people[11], role: "Hut keeper", shift: "05:30–14:00" },
  { person: people[0], role: "Mountain guide", shift: "06:00–15:00" },
  { person: people[5], role: "Ski patrol lead", shift: "07:00–16:30" },
  { person: people[2], role: "Weather forecaster", shift: "04:30–12:00" },
  { person: people[10], role: "Cook", shift: "05:00–13:30" },
];

export default function ListDemo() {
  const heading = useId();
  return (
    <section className="w-full max-w-md">
      <div className="mb-4 px-1">
        <h3 id={heading} className="text-sm leading-5 font-medium text-foreground">
          Kitakaze hut, winter crew
        </h3>
        <p className="text-[13px] leading-5 text-muted-foreground">Five on the rota this week, 2,450 m above Hakuba.</p>
      </div>
      <List variant="inset" aria-labelledby={heading}>
        {crew.map(({ person, role, shift }) => (
          <ListItem
            key={person.handle}
            media={<img src={person.avatar} alt="" draggable={false} className="size-9 rounded-full bg-muted" />}
            title={person.name}
            description={role}
            meta={shift}
            actions={
              <Dropdown>
                <IconButton variant="ghost" size="sm" aria-label={`Options for ${person.name}`}>
                  <MoreHorizontal />
                </IconButton>
                <DropdownMenu aria-label={`Options for ${person.name}`} placement="bottom end">
                  <DropdownItem icon={<MessageSquare />}>Message</DropdownItem>
                  <DropdownItem icon={<ArrowLeftRight />}>Swap shift</DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem icon={<UserMinus />} tone="destructive">
                    Take off the rota
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            }
          />
        ))}
      </List>
    </section>
  );
}

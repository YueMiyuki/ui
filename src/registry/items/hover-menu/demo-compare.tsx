"use client";

import { CalendarDays, LogOut, Settings, UserRound } from "lucide-react";
import {
  HoverMenu,
  HoverMenuContent,
  HoverMenuItem,
  HoverMenuSeparator,
  HoverMenuTrigger,
} from "@/components/miyuki-ui/hover-menu";

const kinds = [
  { title: "Plain", line: "Closes the moment the pointer is outside it.", forgiveness: 0 },
  { title: "Forgiving", line: "Holds while a fast pointer overshoots. Lets go if it keeps going.", forgiveness: 1 },
];

export default function HoverMenuCompareDemo() {
  return (
    <div className="grid h-[320px] w-full max-w-xl grid-cols-2 content-start gap-6">
      {kinds.map((kind) => (
        <div key={kind.title} className="flex flex-col items-start gap-3">
          <div className="min-h-[58px]">
            <p className="text-sm font-medium">{kind.title}</p>
            <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{kind.line}</p>
          </div>
          <HoverMenu forgiveness={kind.forgiveness}>
            <HoverMenuTrigger className="border border-border-strong bg-card shadow-xs">Aiko Mori</HoverMenuTrigger>
            <HoverMenuContent>
              <HoverMenuItem icon={<UserRound />}>Profile</HoverMenuItem>
              <HoverMenuItem icon={<CalendarDays />} hint="2">
                Bookings
              </HoverMenuItem>
              <HoverMenuItem icon={<Settings />}>Settings</HoverMenuItem>
              <HoverMenuSeparator />
              <HoverMenuItem icon={<LogOut />} tone="destructive">
                Sign out
              </HoverMenuItem>
            </HoverMenuContent>
          </HoverMenu>
        </div>
      ))}
    </div>
  );
}

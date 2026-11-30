"use client";

import { Bookmark, CircleUserRound, Route, Sun } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { TabBar, TabBarItem } from "@/components/miyuki-ui/tab-bar";

const screens = {
  today: {
    title: "Today",
    line: "Hakuba, Friday 14 February",
    rows: [
      { name: "Happo-one", text: "Lifts open at 08:00 with 18 cm of new snow" },
      { name: "Summit wind", text: "Northwest, 22 km/h, easing after noon" },
      { name: "Avalanche danger", text: "Moderate above 2,000 m" },
    ],
  },
  routes: {
    title: "Routes",
    line: "Four planned for this week",
    rows: [
      { name: "Happo pond loop", text: "6.4 km, about 2 h 40 min" },
      { name: "Karamatsu ridge", text: "9.1 km, about 4 h 15 min" },
      { name: "Lower forest trail", text: "3.2 km, about 1 h 10 min" },
    ],
  },
  saved: {
    title: "Saved",
    line: "Three new since Monday",
    rows: [
      { name: "Hakuba Sanso hut", text: "Open until 20 April" },
      { name: "Tsugaike gondola", text: "First car at 07:30" },
      { name: "Kurobe dam viewpoint", text: "The road opens in May" },
    ],
  },
  you: {
    title: "You",
    line: "Aiko Tanaka, mountain guide",
    rows: [
      { name: "This season", text: "23 days out, 61,204 m climbed" },
      { name: "Next booking", text: "Karamatsu ridge, Saturday at 06:10" },
      { name: "Emergency contact", text: "Kenji Mori" },
    ],
  },
} as const;

type Tab = keyof typeof screens;

export default function TabBarDemo() {
  const [tab, setTab] = useState<Tab>("today");
  const reduce = useReducedMotion();
  const screen = screens[tab];

  return (
    <div className="flex size-full items-center justify-center p-4">
      <div className="relative h-full max-h-[520px] w-full max-w-[340px] overflow-clip rounded-3xl border border-border bg-background">
        <motion.div
          key={tab}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 34 }}
          className="flex flex-col px-6 pt-10"
        >
          <h2 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.03em] text-foreground [text-box:trim-start_cap_alphabetic]">
            {screen.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{screen.line}</p>
          <ul className="mt-7 flex flex-col divide-y divide-border border-y border-border">
            {screen.rows.map((row) => (
              <li key={row.name} className="flex flex-col gap-0.5 py-3.5">
                <span className="text-sm font-medium text-foreground [text-box:trim-start_cap_alphabetic]">
                  {row.name}
                </span>
                <span className="text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">{row.text}</span>
              </li>
            ))}
          </ul>
        </motion.div>
        <div className="absolute inset-x-0 bottom-5 flex justify-center px-3">
          <TabBar aria-label="Trail app" value={tab} onChange={(next) => setTab(next as Tab)}>
            <TabBarItem value="today" label="Today" icon={<Sun strokeWidth={1.75} />} />
            <TabBarItem value="routes" label="Routes" icon={<Route strokeWidth={1.75} />} />
            <TabBarItem value="saved" label="Saved" badge={3} icon={<Bookmark strokeWidth={1.75} />} />
            <TabBarItem value="you" label="You" icon={<CircleUserRound strokeWidth={1.75} />} />
          </TabBar>
        </div>
      </div>
    </div>
  );
}

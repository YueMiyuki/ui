"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Key } from "react-aria-components";
import { Skeleton } from "@/components/miyuki-ui/skeleton";
import { Switch } from "@/components/miyuki-ui/switch";
import { Tab, TabList, TabPanel, Tabs } from "@/components/miyuki-ui/tabs";

const LOAD = 400;

const panels = [
  {
    id: "snow",
    name: "Snow",
    rows: [
      ["Base at the summit", "212 cm"],
      ["New snow, last 24 hours", "18 cm"],
      ["Freezing level", "640 m"],
    ],
  },
  {
    id: "lifts",
    name: "Lifts",
    rows: [
      ["Running", "38 of 41"],
      ["Gondola to Happo", "Holding for wind"],
      ["Last ride up", "16:30"],
    ],
  },
  {
    id: "roads",
    name: "Roads",
    rows: [
      ["Route 148", "Open, chains advised"],
      ["Shuttle from Hakuba Station", "Every 20 minutes"],
      ["Happo car park", "Full by 9:10"],
    ],
  },
];

const clock = () => performance.now();

function describe(lead: number) {
  const wait = Math.max(0, LOAD - lead);
  if (lead < 16) return `Loading began at the press, so the wait was ${LOAD} ms.`;
  if (wait < 1) return `Loading began ${lead} ms before the press, so there was no wait.`;
  return `Loading began ${lead} ms before the press, so the wait was ${wait} ms.`;
}

export default function TabsPreloadDemo() {
  const [preload, setPreload] = useState(true);
  const [selected, setSelected] = useState<Key>("snow");
  const [ready, setReady] = useState<Set<Key>>(() => new Set(["snow"]));
  const [note, setNote] = useState("Press a tab to see when its panel began loading.");
  const loads = useRef(new Map<Key, { at: number; timer: number }>());

  useEffect(() => {
    const all = loads.current;
    return () => {
      for (const load of all.values()) window.clearTimeout(load.timer);
    };
  }, []);

  const start = (key: Key) => {
    if (loads.current.has(key) || ready.has(key)) return;
    const timer = window.setTimeout(() => {
      setReady((was) => new Set(was).add(key));
    }, LOAD);
    loads.current.set(key, { at: clock(), timer });
  };

  const discard = (key: Key) => {
    const load = loads.current.get(key);
    if (load) window.clearTimeout(load.timer);
    loads.current.delete(key);
    setReady((was) => {
      const next = new Set(was);
      next.delete(key);
      return next;
    });
  };

  const drop = (key: Key) => {
    if (key !== selected) discard(key);
  };

  const choose = (key: Key) => {
    const now = clock();
    const load = loads.current.get(key);
    if (!ready.has(key)) start(key);
    setNote(describe(load ? Math.round(now - load.at) : 0));
    discard(selected);
    setSelected(key);
  };

  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <Tabs selectedKey={selected} onSelectionChange={choose} onAim={preload ? start : undefined} onAimEnd={drop}>
        <TabList aria-label="Hakuba today">
          {panels.map((panel) => (
            <Tab key={panel.id} id={panel.id}>
              {panel.name}
            </Tab>
          ))}
        </TabList>
        {panels.map((panel) => (
          <TabPanel key={panel.id} id={panel.id} aria-busy={!ready.has(panel.id) || undefined}>
            {ready.has(panel.id) ? (
              <motion.dl
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="divide-y divide-border"
              >
                {panel.rows.map(([name, value]) => (
                  <div key={name} className="flex h-10 items-center justify-between gap-4">
                    <dt className="text-muted-foreground">{name}</dt>
                    <dd className="text-end font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
              </motion.dl>
            ) : (
              <div className="divide-y divide-border">
                {panel.rows.map(([name], i) => (
                  <div key={name} className="flex h-10 items-center justify-between gap-4">
                    <Skeleton className={i === 1 ? "h-3 w-44 bg-foreground/[0.07]" : "h-3 w-32 bg-foreground/[0.07]"} />
                    <Skeleton className="h-3 w-16 bg-foreground/[0.07]" />
                  </div>
                ))}
              </div>
            )}
          </TabPanel>
        ))}
      </Tabs>
      <div className="flex flex-col gap-4 border-t border-border pt-4">
        <p
          aria-live="polite"
          className="text-[13px] text-muted-foreground tabular-nums [text-box:trim-start_cap_alphabetic]"
        >
          {note}
        </p>
        <Switch isSelected={preload} onChange={setPreload}>
          Load each panel on approach
        </Switch>
      </div>
    </div>
  );
}

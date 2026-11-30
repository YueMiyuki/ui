"use client";

import { CloudSnow, NotebookPen, Sunrise, TrainFront, TriangleAlert, Waves } from "lucide-react";
import { type ComponentType, useEffect, useRef, useState } from "react";
import { SnapGrid, SnapGridItem } from "@/components/miyuki-ui/snap-grid";

const widgets: {
  id: string;
  title: string;
  figure: string;
  line: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: "weather", title: "Weather", figure: "−6°", line: "Light snow, 12 km/h", icon: CloudSnow },
  { id: "train", title: "Next train", figure: "06:42", line: "Rapid to Sapporo", icon: TrainFront },
  { id: "tide", title: "Tide", figure: "1.42 m", line: "Rising, high 14:08", icon: Waves },
  { id: "sunrise", title: "Sunrise", figure: "06:51", line: "Sunset at 16:12", icon: Sunrise },
  { id: "avalanche", title: "Avalanche", figure: "Level 3", line: "Considerable", icon: TriangleAlert },
  { id: "note", title: "Note", figure: "Chains on", line: "Past the second bend", icon: NotebookPen },
];

const wide = { weather: 0, train: 1, tide: 3, sunrise: 5, avalanche: 6, note: 8 };
const narrow = { weather: 0, train: 1, tide: 2, sunrise: 3, avalanche: 4, note: 6 };

export default function SnapGridDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSmall(el.offsetWidth < 560));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full max-w-[880px]">
      <SnapGrid
        key={small ? "narrow" : "wide"}
        aria-label="Today in Otaru"
        columns={small ? 2 : 4}
        rows={small ? 4 : 3}
        defaultLayout={small ? narrow : wide}
      >
        {widgets.map(({ id, title, figure, line, icon: Icon }) => (
          <SnapGridItem key={id} id={id} aria-label={title} className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
              {title}
              <Icon className="size-4 shrink-0 opacity-70" />
            </span>
            <span className="truncate text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums">
              {figure}
            </span>
            <span className="overflow-x-clip text-xs text-ellipsis whitespace-nowrap text-muted-foreground [text-box:trim-end_cap_alphabetic]">
              {line}
            </span>
          </SnapGridItem>
        ))}
      </SnapGrid>
    </div>
  );
}

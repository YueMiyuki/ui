"use client";

import { Package } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import { SnapGrid, SnapGridItem, type SnapGridRelease } from "@/components/miyuki-ui/snap-grid";
import { Switch } from "@/components/miyuki-ui/switch";

const CELLS = 5;
const GAP = 12;
const counts = ["no cells", "one cell", "two cells", "three cells", "four cells"];

function describe(r: SnapGridRelease) {
  const speed = `${Math.round(r.speed).toLocaleString("en-US")} px/s`;
  const short = Math.abs(r.cell - r.under);
  if (r.speed <= 200) return `Let go almost at rest, at ${speed}, and dropped where it was.`;
  if (!r.reach) return `Let go at ${speed} and dropped where it was let go.`;
  if (!short) return `Let go at ${speed} right over the cell it was heading for.`;
  return `Let go ${counts[short]} short at ${speed} and landed where it was heading.`;
}

export default function SnapGridThrowDemo() {
  const [forgiving, setForgiving] = useState(true);
  const [line, setLine] = useState("Throw the tile toward the far end and let go early.");
  const [mark, setMark] = useState<{ n: number; x: number; y: number; tx: number; ty: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const point = useRef({ x: 0, y: 0 });

  return (
    <div className="w-full max-w-2xl">
      <div className="mb-4 flex justify-end">
        <Switch isSelected={forgiving} onChange={setForgiving}>
          Forgiving drops
        </Switch>
      </div>
      <div
        className="relative"
        onPointerUpCapture={(e) => {
          const el = board.current;
          if (!el) return;
          const r = el.getBoundingClientRect();
          const k = el.offsetWidth ? r.width / el.offsetWidth : 1;
          point.current = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
        }}
      >
        {mark && (
          <motion.svg
            key={mark.n}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full overflow-visible text-brand"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <line
              x1={mark.x}
              y1={mark.y}
              x2={mark.tx}
              y2={mark.ty}
              stroke="currentColor"
              strokeOpacity={0.4}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            <circle cx={mark.x} cy={mark.y} r={5} fill="none" stroke="currentColor" strokeWidth={1.5} />
          </motion.svg>
        )}
        <SnapGrid
          ref={board}
          aria-label="Parcel track"
          columns={CELLS}
          rows={1}
          gap={GAP}
          throwable={forgiving}
          defaultLayout={{ parcel: 0 }}
          onRelease={(r) => {
            const el = board.current;
            if (el && r.speed > 200) {
              const w = (el.offsetWidth - GAP * (CELLS - 1)) / CELLS;
              setMark((m) => ({
                n: (m?.n ?? 0) + 1,
                ...point.current,
                tx: r.cell * (w + GAP) + w / 2,
                ty: el.offsetHeight / 2,
              }));
            }
            setLine(describe(r));
          }}
          className="h-28"
        >
          <SnapGridItem
            id="parcel"
            aria-label="Parcel for Otaru"
            className="flex flex-col justify-between p-3 max-sm:items-center max-sm:justify-center max-sm:p-0"
          >
            <Package aria-hidden="true" className="size-5 text-muted-foreground" />
            <span className="[text-box:trim-end_cap_alphabetic] max-sm:hidden">
              <span className="block font-medium text-sm">Parcel</span>
              <span className="block text-muted-foreground text-xs">To Otaru, 2.4 kg</span>
            </span>
          </SnapGridItem>
        </SnapGrid>
      </div>
      <p aria-live="polite" className="mt-4 text-[13px] text-muted-foreground tabular-nums">
        {line}
      </p>
    </div>
  );
}

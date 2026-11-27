"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { type ComponentProps, type KeyboardEvent, type Ref, useEffect, useRef, useState } from "react";
import { useForgivingTarget } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface PageDotsProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  count: number;
  value?: number;
  defaultValue?: number;
  onChange?: (index: number) => void;
  max?: number;
  "aria-label"?: string;
  itemLabel?: (index: number, count: number) => string;
  compact?: boolean;
  forgiving?: boolean;
  ref?: Ref<HTMLDivElement>;
}

const PITCH = 24;
const COMPACT = 14;
const DROP = 4;
const MARGIN = 2;
const HEAD = { type: "spring", stiffness: 900, damping: 54 } as const;
const TAIL = { type: "spring", stiffness: 300, damping: 31 } as const;

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const SLIDE = (() => {
  const w0 = Math.sqrt(420);
  const z = 34 / (2 * w0);
  const wd = w0 * Math.sqrt(1 - z * z);
  const end = Math.log(400 / Math.sqrt(1 - z * z)) / (z * w0);
  const points: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * end;
    const v = i === 40 ? 1 : 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
    points.push(String(r3(v)));
  }
  return `${Math.round(end * 1000)}ms linear(${points.join(", ")})`;
})();

const centre = (i: number, pitch: number) => i * pitch + pitch / 2;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function slide(start: number, index: number, count: number, shown: number) {
  const last = Math.max(0, count - shown);
  let s = clamp(start, 0, last);
  if (index < s + MARGIN) s = index - MARGIN;
  if (index > s + shown - 1 - MARGIN) s = index - (shown - 1 - MARGIN);
  return clamp(s, 0, last);
}

function sizeAt(i: number, start: number, count: number, shown: number) {
  const pos = i - start;
  if (pos < 0 || pos >= shown) return 0;
  let scale = 1;
  if (start > 0) scale = Math.min(scale, pos === 0 ? 0.45 : pos === 1 ? 0.72 : 1);
  if (start + shown < count) scale = Math.min(scale, pos === shown - 1 ? 0.45 : pos === shown - 2 ? 0.72 : 1);
  return scale;
}

function Dot({
  forgiving,
  hold,
  ...props
}: ComponentProps<"button"> & { forgiving: boolean; hold: (el: HTMLButtonElement | null) => void }) {
  const own = useRef<HTMLButtonElement | null>(null);
  useForgivingTarget(own, { disabled: !forgiving, maxReach: 20 });
  return (
    <button
      {...props}
      type="button"
      ref={(el) => {
        own.current = el;
        hold(el);
      }}
    />
  );
}

export function PageDots({
  count,
  value,
  defaultValue = 0,
  onChange,
  max = 7,
  "aria-label": ariaLabel = "Pages",
  itemLabel = (i, n) => `Page ${i + 1} of ${n}`,
  compact = false,
  forgiving = true,
  className,
  ...props
}: PageDotsProps) {
  const reduce = useReducedMotion() === true;
  const pitch = compact ? COMPACT : PITCH;
  const [own, setOwn] = useState(defaultValue);
  const index = clamp(Math.round(value ?? own), 0, Math.max(0, count - 1));
  const shown = Math.max(1, Math.min(max, count));
  const [start, setStart] = useState(() => slide(0, index, count, shown));
  const next = slide(start, index, count, shown);
  if (next !== start) setStart(next);

  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const head = useMotionValue(centre(index, pitch));
  const tail = useMotionValue(centre(index, pitch));
  const x = useTransform(() => Math.min(head.get(), tail.get()) - DROP);
  const width = useTransform(() => Math.abs(head.get() - tail.get()) + DROP * 2);

  useEffect(() => {
    const to = centre(index, pitch);
    if (reduce) {
      head.jump(to);
      tail.jump(to);
      return;
    }
    const a = animate(head, to, HEAD);
    const b = animate(tail, to, TAIL);
    return () => {
      a.stop();
      b.stop();
    };
  }, [index, pitch, reduce, head, tail]);

  const go = (i: number, focus: boolean) => {
    const to = clamp(i, 0, count - 1);
    if (value === undefined) setOwn(to);
    if (to !== index) onChange?.(to);
    if (focus) buttons.current[to]?.focus();
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const moves: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    let to: number | undefined;
    if (event.key in moves) to = index + moves[event.key];
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = count - 1;
    if (to === undefined) return;
    event.preventDefault();
    go(to, true);
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      {...props}
      onKeyDown={keyDown}
      className={cn("relative inline-flex overflow-clip", className)}
      style={{ width: shown * pitch, ...props.style }}
    >
      <div
        className="relative flex shrink-0"
        style={{
          transform: `translateX(${-start * pitch}px)`,
          transition: reduce ? "none" : `transform ${SLIDE}`,
        }}
      >
        {Array.from({ length: count }, (_, i) => {
          const scale = sizeAt(i, start, count, shown);
          return (
            <Dot
              key={i}
              forgiving={forgiving}
              hold={(el) => {
                buttons.current[i] = el;
              }}
              tabIndex={i === index ? 0 : -1}
              aria-label={itemLabel(i, count)}
              aria-current={i === index ? "true" : undefined}
              aria-hidden={scale === 0 ? true : undefined}
              onClick={() => go(i, false)}
              className="group/dot grid h-6 shrink-0 cursor-default place-items-center outline-none"
              style={{ width: pitch }}
            >
              <span
                className={cn(
                  "block size-1.5 rounded-full bg-foreground/20 transition-[background-color,box-shadow] duration-150",
                  "group-hover/dot:bg-foreground/45 group-data-[near]/dot:bg-foreground/45 group-focus-visible/dot:ring-[3px] group-focus-visible/dot:ring-ring",
                )}
                style={{
                  transform: `scale(${scale})`,
                  opacity: scale === 0 ? 0 : 1,
                  transition: reduce
                    ? "background-color 150ms, box-shadow 150ms"
                    : `transform ${SLIDE}, opacity 200ms ease, background-color 150ms, box-shadow 150ms`,
                }}
              />
            </Dot>
          );
        })}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-6 overflow-visible"
          width={count * pitch}
          height={24}
        >
          <motion.rect x={x} y={12 - DROP} width={width} height={DROP * 2} rx={DROP} className="fill-brand" />
        </svg>
      </div>
    </div>
  );
}

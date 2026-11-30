"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type BeforeAfterMode = "drag" | "hover";

export interface BeforeAfterProps extends Omit<ComponentProps<"div">, "children"> {
  first: ReactNode;
  second: ReactNode;
  initial?: number;
  mode?: BeforeAfterMode;
  autoplay?: boolean;
  autoplayDuration?: number;
  labels?: [string, string];
  fine?: boolean | number;
  "aria-label"?: string;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const SWEEP: [number, number] = [14, 86];

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const tick = "bg-white shadow-[0_0_0_0.5px_oklch(0.2_0.03_250/0.35),0_0_3px_oklch(0.2_0.03_250/0.3)]";

const PACE = 80;
const HUSH = 160;
const MARKS = Array.from({ length: 15 }, (_, i) => i - 7);
const NICE = [1, 2, 5];

function pace(log: number[], t: number, d: number, dt: number) {
  const span = Math.min(Math.max(dt, 0), 20);
  log.push(t, d, span);
  while (log.length > 3 && log[0] < t - PACE) log.splice(0, 3);
  let dist = 0;
  let time = 0;
  for (let i = 0; i < log.length; i += 3) {
    dist += log[i + 1];
    time += log[i + 2];
  }
  const avg = time > 0 ? (dist * 1000) / time : 0;
  return { avg, quick: Math.max(avg, (d * 1000) / Math.max(span, 8)) };
}

function advance(pos: number, d: number, gain: number, lo: number, hi: number) {
  let p = pos;
  let left = d;
  if (left > 0) {
    if (p < lo) {
      const take = Math.min(lo - p, left);
      p += take;
      left -= take;
    }
    if (left > 0 && p < hi) {
      const take = Math.min((hi - p) / gain, left);
      p += take * gain;
      left -= take;
    }
    return p + left;
  }
  if (p > hi) {
    const take = Math.max(hi - p, left);
    p += take;
    left -= take;
  }
  if (left < 0 && p > lo) {
    const take = Math.max((lo - p) / gain, left);
    p += take * gain;
    left -= take;
  }
  return p + left;
}

function graduation(px: number) {
  if (!(px > 0)) return 6;
  for (let i = 0; i < 30; i++) {
    const g = px * NICE[i % 3] * 10 ** Math.floor(i / 3);
    if (g >= 4) return g;
  }
  return px;
}

function useCue(lowest: number) {
  const cue = useMotionValue(0);
  const lit = useRef(false);
  const hush = useRef(0);
  useEffect(() => () => window.clearTimeout(hush.current), []);
  const light = (on: boolean) => {
    window.clearTimeout(hush.current);
    if (lit.current === on) return;
    lit.current = on;
    animate(cue, on ? 1 : 0, { duration: on ? 0.18 : 0.1, ease: "easeOut" });
  };
  const wait = () => {
    window.clearTimeout(hush.current);
    if (lowest < 1) hush.current = window.setTimeout(() => light(true), HUSH);
  };
  const judge = (avg: number, quick: number) => {
    if (lowest >= 1) return;
    light(lit.current ? avg < 170 && quick < 260 : quick < 130);
    wait();
  };
  return { cue, light, wait, judge };
}

function Layer({ content, alt, className }: { content: ReactNode; alt: string; className?: string }) {
  if (typeof content === "string") {
    return (
      <img
        src={content}
        alt={alt}
        draggable={false}
        className={cn("pointer-events-none absolute inset-0 size-full object-cover", className)}
      />
    );
  }
  return <div className={cn("absolute inset-0", className)}>{content}</div>;
}

export function BeforeAfter({
  first,
  second,
  initial = 50,
  mode = "drag",
  autoplay = false,
  autoplayDuration = 5000,
  labels,
  fine = true,
  className,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  "aria-label": ariaLabel,
  ...props
}: BeforeAfterProps) {
  const reduced = useReducedMotion() ?? false;
  const root = useRef<HTMLDivElement>(null);
  const spring = useRef<AnimationPlaybackControls | null>(null);
  const sweep = useRef<(() => void) | null>(null);
  const goal = useRef(clamp(initial));
  const pos = useMotionValue(clamp(initial));
  const [value, setValue] = useState(Math.round(clamp(initial)));
  const [dragging, setDragging] = useState(false);
  const [takenOver, setTakenOver] = useState(false);
  const [held, setHeld] = useState(false);
  const lowest = fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine));
  const grip = useRef<{ id: number; last: number; pos: number; t: number; log: number[] } | null>(null);
  const width = useMotionValue(1);
  const at = useTransform(() => (pos.get() / 100) * width.get());
  const { cue, light, wait, judge } = useCue(lowest);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => width.set(Math.max(1, el.offsetWidth));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  useMotionValueEvent(pos, "change", (v) => setValue(Math.round(v)));

  const clip = useTransform(pos, (p) => `inset(0 0 0 ${p}%)`);
  const left = useTransform(pos, (p) => `${p}%`);
  const firstLabel = useTransform(pos, [8, 20], [0, 1]);
  const secondLabel = useTransform(pos, [80, 92], [1, 0]);

  const sweeping = autoplay && !reduced && !takenOver && !held;

  useEffect(() => {
    if (!sweeping) return;
    const [lo, hi] = SWEEP;
    const seconds = autoplayDuration / 1000;
    const from = pos.get();
    const towards = from < (lo + hi) / 2 ? hi : lo;
    let cancelled = false;
    let controls = animate(pos, towards, {
      duration: Math.max(0.4, (seconds * Math.abs(towards - from)) / (hi - lo)),
      ease: "easeInOut",
    });
    controls.then(() => {
      if (cancelled) return;
      controls = animate(pos, [towards, towards === hi ? lo : hi], {
        duration: seconds,
        ease: "easeInOut",
        repeat: Infinity,
        repeatType: "reverse",
      });
    });
    const stop = () => {
      cancelled = true;
      controls.stop();
    };
    sweep.current = stop;
    return () => {
      stop();
      sweep.current = null;
    };
  }, [sweeping, autoplayDuration, pos]);

  function takeOver() {
    if (takenOver) return;
    sweep.current?.();
    goal.current = pos.get();
    setTakenOver(true);
  }

  function moveTo(target: number, smooth: boolean) {
    spring.current?.stop();
    const next = clamp(target);
    goal.current = next;
    if (smooth && !reduced) spring.current = animate(pos, next, SETTLE);
    else pos.set(next);
  }

  function fromPointer(clientX: number) {
    const rect = root.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return pos.get();
    return ((clientX - rect.left) / rect.width) * 100;
  }

  const follows = (e: PointerEvent) => mode === "hover" && e.pointerType !== "touch";

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const big = e.shiftKey ? 10 : 1;
    const steps: Record<string, number> = {
      ArrowLeft: -big,
      ArrowRight: big,
      ArrowDown: -big,
      ArrowUp: big,
      PageDown: -10,
      PageUp: 10,
    };
    let target: number | null = null;
    if (!(e.key in steps) && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    takeOver();
    if (e.key in steps) target = Math.round(goal.current) + steps[e.key];
    if (e.key === "Home") target = 0;
    if (e.key === "End") target = 100;
    if (target == null) return;
    moveTo(target, Math.abs(target - pos.get()) > 2);
  }

  const name = ariaLabel ?? (labels ? `Compare ${labels[0]} and ${labels[1]}` : "Comparison divider");

  return (
    <div
      {...props}
      ref={root}
      data-mode={mode}
      data-dragging={dragging || undefined}
      className={cn(
        "group/before-after relative isolate aspect-[16/10] w-full touch-pan-y overflow-clip rounded-2xl bg-muted select-none",
        mode === "drag" && "cursor-ew-resize",
        className,
      )}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType === "touch") return;
        if (follows(e)) {
          takeOver();
          moveTo(fromPointer(e.clientX), true);
        } else setHeld(true);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        if (e.pointerType !== "touch") setHeld(false);
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (e.button !== 0 || follows(e)) return;
        takeOver();
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        const knob = lowest < 1 && (e.target as Element).closest("[role=slider]");
        if (!knob) moveTo(fromPointer(e.clientX), true);
        if (lowest < 1) {
          grip.current = {
            id: e.pointerId,
            last: e.clientX,
            pos: knob ? goal.current : clamp(fromPointer(e.clientX)),
            t: e.timeStamp,
            log: [],
          };
          wait();
        }
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        const g = grip.current;
        if (dragging && g && g.id === e.pointerId) {
          const el = e.currentTarget;
          const length = el.getBoundingClientRect().width;
          const moved = e.clientX - g.last;
          g.last = e.clientX;
          if (!moved || !length) return;
          const k = length / Math.max(1, el.offsetWidth);
          const { avg, quick } = pace(g.log, e.timeStamp, Math.abs(moved) / k, e.timeStamp - g.t);
          g.t = e.timeStamp;
          g.pos = advance(g.pos, (moved / length) * 100, pointerGain(quick, lowest), 0, 100);
          moveTo(g.pos, false);
          judge(avg, quick);
        } else if (dragging || follows(e)) moveTo(fromPointer(e.clientX), false);
      }}
      onPointerUp={(e) => {
        onPointerUp?.(e);
        grip.current = null;
        setDragging(false);
        light(false);
      }}
      onPointerCancel={(e) => {
        onPointerCancel?.(e);
        grip.current = null;
        setDragging(false);
        light(false);
      }}
    >
      <Layer content={first} alt={labels?.[0] ?? ""} />
      <motion.div className="absolute inset-0" style={{ clipPath: clip }}>
        <Layer content={second} alt={labels?.[1] ?? ""} />
      </motion.div>

      {labels ? (
        <>
          <motion.span
            aria-hidden="true"
            style={{ opacity: firstLabel }}
            className="pointer-events-none absolute top-3 left-3 rounded-full border border-foreground/10 bg-card/75 px-2.5 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur-md"
          >
            {labels[0]}
          </motion.span>
          <motion.span
            aria-hidden="true"
            style={{ opacity: secondLabel }}
            className="pointer-events-none absolute top-3 right-3 rounded-full border border-foreground/10 bg-card/75 px-2.5 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur-md"
          >
            {labels[1]}
          </motion.span>
        </>
      ) : null}

      {lowest < 1 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 z-10 -mt-1 h-2">
          {MARKS.map((i) => (
            <Mark key={i} i={i} at={at} span={width} glow={cue} reduce={reduced} />
          ))}
        </div>
      )}
      <motion.div className="pointer-events-none absolute inset-y-0 z-10 w-0" style={{ left }}>
        <span
          aria-hidden="true"
          className="absolute inset-y-0 -left-px w-0.5 bg-white/85 shadow-[0_0_0_0.5px_oklch(0.2_0.03_250/0.18),0_0_12px_oklch(0.2_0.03_250/0.25)]"
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={labels ? `${value}% ${labels[0]}, ${100 - value}% ${labels[1]}` : `${value}%`}
          onKeyDown={handleKeyDown}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className={cn(
            "pointer-events-auto absolute top-1/2 left-0 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full",
            "border border-border-strong bg-card text-foreground/70 shadow-md outline-none",
            "transition-[transform,box-shadow,color] duration-200 ease-settle",
            "focus-visible:ring-[3px] focus-visible:ring-ring",
            "group-data-[dragging]/before-after:scale-[1.08] group-data-[dragging]/before-after:text-foreground group-data-[dragging]/before-after:shadow-lg",
            mode === "drag" ? "cursor-ew-resize" : "cursor-default",
          )}
        >
          <ChevronLeft className="-mr-0.5 size-3.5" strokeWidth={2.25} />
          <ChevronRight className="-ml-0.5 size-3.5" strokeWidth={2.25} />
        </div>
      </motion.div>
    </div>
  );
}

interface MarkProps {
  i: number;
  at: MotionValue<number>;
  span: MotionValue<number>;
  glow: MotionValue<number>;
  reduce: boolean;
}

function Mark({ i, at, span, glow, reduce }: MarkProps) {
  const spot = useTransform(() => {
    const g = graduation(span.get() / 100);
    return (Math.floor(at.get() / g) + i) * g;
  });
  const x = useTransform(spot, (p) => Math.round(p - 0.5));
  const opacity = useTransform(() => {
    const p = spot.get();
    const a = at.get();
    const s = span.get();
    const c = glow.get();
    const g = graduation(s / 100);
    const u = (p - a) / (Math.max(64, g * 6) * (reduce ? 1 : 0.4 + 0.6 * c));
    if (p < 1 || p > s - 1 || Math.abs(u) >= 1) return 0;
    return c * (1 - u * u) ** 2;
  });
  return <motion.span className={cn("absolute top-0 left-0 h-full w-px rounded-full", tick)} style={{ x, opacity }} />;
}

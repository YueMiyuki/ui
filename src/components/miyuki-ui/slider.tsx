"use client";

import {
  AnimatePresence,
  animate,
  type MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type SyntheticEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Slider as AriaSlider,
  type SliderProps as AriaSliderProps,
  composeRenderProps,
  Label,
  SliderOutput,
  type SliderRenderProps,
  SliderThumb,
  SliderTrack,
  useLocale,
} from "react-aria-components";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type SliderSize = "sm" | "md";

type SliderState = SliderRenderProps["state"];

const sizes = {
  md: { thumb: 18, bar: "h-1.5", thumbClass: "size-[18px]", track: "h-[18px]" },
  sm: { thumb: 16, bar: "h-1", thumbClass: "size-4", track: "h-4" },
} as const;

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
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

function closest(state: SliderState, value: number) {
  const split = state.values.findIndex((v) => value - v < 0);
  if (split === 0) return 0;
  if (split === -1) return state.values.length - 1;
  const before = state.values[split - 1];
  const after = state.values[split];
  return Math.abs(before - value) < Math.abs(after - value) ? split - 1 : split;
}

export interface SliderProps<T extends number | number[] = number | number[]>
  extends Omit<AriaSliderProps<T>, "children"> {
  label?: ReactNode;
  showValue?: boolean;
  marks?: number[];
  size?: SliderSize;
  thumbLabels?: [string, string];
  fine?: boolean | number;
  ref?: Ref<HTMLDivElement>;
}

export function Slider<T extends number | number[]>({
  label,
  showValue = true,
  marks,
  size = "md",
  thumbLabels = ["Minimum", "Maximum"],
  fine = true,
  minValue = 0,
  maxValue = 100,
  className,
  ...props
}: SliderProps<T>) {
  const lowest = fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine));

  return (
    <AriaSlider
      {...props}
      minValue={minValue}
      maxValue={maxValue}
      className={composeRenderProps(className, (cls) =>
        cn("flex w-full flex-col gap-1.5 data-[disabled]:opacity-50", cls),
      )}
    >
      {({ state }) => (
        <>
          {(label != null || showValue) && (
            <div className="flex items-baseline justify-between gap-4">
              {label != null ? <Label className="text-sm font-medium text-foreground">{label}</Label> : <span />}
              {showValue && (
                <SliderOutput
                  className={({ state: s }) =>
                    cn(
                      "text-sm text-muted-foreground tabular-nums transition-opacity duration-150 ease-settle",
                      s.values.length === 1 && s.isThumbDragging(0) && "opacity-0",
                    )
                  }
                >
                  {({ state: s }) => s.values.map((_, i) => s.getThumbValueLabel(i)).join(" – ")}
                </SliderOutput>
              )}
            </div>
          )}
          <Track
            state={state}
            size={size}
            marks={marks}
            minValue={minValue}
            maxValue={maxValue}
            thumbLabels={thumbLabels}
            fine={fine !== false && props.orientation !== "vertical"}
            lowest={lowest}
          />
        </>
      )}
    </AriaSlider>
  );
}

interface TrackProps {
  state: SliderState;
  size: SliderSize;
  marks?: number[];
  minValue: number;
  maxValue: number;
  thumbLabels: [string, string];
  fine: boolean;
  lowest: number;
}

interface Grip {
  id: number;
  index: number;
  last: number;
  pos: number;
  lo: number;
  hi: number;
  t: number;
  log: number[];
}

function Track({ state, size, marks, minValue, maxValue, thumbLabels, fine, lowest }: TrackProps) {
  const reduce = useReducedMotion() ?? false;
  const { direction } = useLocale();
  const s = sizes[size];
  const half = s.thumb / 2;
  const box = useRef<HTMLDivElement>(null);
  const grip = useRef<Grip | null>(null);
  const lit = useRef(false);
  const hush = useRef(0);
  const cue = useMotionValue(0);
  const span = useMotionValue(1);
  const spot = useMotionValue(0);
  const [active, setActive] = useState(0);
  const at = useTransform(() => spot.get() * span.get());

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => span.set(Math.max(1, el.offsetWidth));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [span]);

  const percent = state.getThumbPercent(Math.min(active, state.values.length - 1));
  useLayoutEffect(() => {
    spot.set(percent);
  }, [percent, spot]);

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

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (state.isDisabled || grip.current) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey)) return;
    const el = event.currentTarget;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    event.stopPropagation();
    const flip = direction === "rtl";
    const hit = (event.target as Element).closest("[data-thumb]");
    let index: number;
    let pos: number;
    if (hit && el.contains(hit)) {
      index = Number(hit.getAttribute("data-thumb")) || 0;
      pos = state.getThumbPercent(index);
    } else {
      const p = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
      pos = flip ? 1 - p : p;
      index = closest(state, state.getPercentValue(pos));
    }
    if (!state.isThumbEditable(index)) return;
    event.preventDefault();
    el.setPointerCapture(event.pointerId);
    const lo = state.getValuePercent(state.getThumbMinValue(index));
    const hi = state.getValuePercent(state.getThumbMaxValue(index));
    pos = Math.min(hi, Math.max(lo, pos));
    state.setFocusedThumb(index);
    state.setThumbDragging(index, true);
    if (!hit) state.setThumbPercent(index, pos);
    grip.current = { id: event.pointerId, index, last: event.clientX, pos, lo, hi, t: event.timeStamp, log: [] };
    setActive(index);
    wait();
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    const el = event.currentTarget;
    const length = el.getBoundingClientRect().width;
    const moved = (event.clientX - g.last) * (direction === "rtl" ? -1 : 1);
    g.last = event.clientX;
    if (!moved || !length) return;
    const k = length / Math.max(1, el.offsetWidth);
    const { avg, quick } = pace(g.log, event.timeStamp, Math.abs(moved) / k, event.timeStamp - g.t);
    g.t = event.timeStamp;
    g.pos = advance(g.pos, moved / length, pointerGain(quick, lowest), g.lo, g.hi);
    state.setThumbPercent(g.index, Math.min(g.hi, Math.max(g.lo, g.pos)));
    if (lowest < 1) {
      light(lit.current ? avg < 170 && quick < 260 : quick < 130);
      wait();
    }
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    state.setThumbDragging(g.index, false);
    light(false);
  };

  const hold = (event: SyntheticEvent) => {
    if (grip.current) event.stopPropagation();
  };

  const range = state.values.length > 1;
  const start = range ? state.getThumbPercent(0) * 100 : 0;
  const end = state.getThumbPercent(state.values.length - 1) * 100;
  const extent = maxValue - minValue || 1;
  const flip = direction === "rtl";
  const unit = state.step / extent;

  return (
    <SliderTrack
      ref={box}
      className={cn("relative data-[disabled]:cursor-not-allowed", s.track)}
      style={{ marginInline: half }}
      {...(fine
        ? {
            onPointerDownCapture: onDown,
            onPointerMove: onMove,
            onPointerUp: onUp,
            onPointerCancel: onUp,
            onLostPointerCapture: onUp,
            onMouseDownCapture: hold,
            onTouchStartCapture: hold,
          }
        : {})}
    >
      <div
        className={cn("absolute top-1/2 -translate-y-1/2 rounded-full bg-muted ring-1 ring-border ring-inset", s.bar)}
        style={{ insetInline: -half }}
      />
      <div
        className={cn("absolute top-1/2 -translate-y-1/2 rounded-full bg-brand", s.bar)}
        style={
          range
            ? { insetInlineStart: `${start}%`, width: `${end - start}%` }
            : { insetInlineStart: -half, width: `calc(${end}% + ${half}px)` }
        }
      />
      {marks?.map((mark) => (
        <span
          key={mark}
          aria-hidden="true"
          className="absolute top-full mt-0.5 h-1.5 w-px -translate-x-1/2 rounded-full bg-border-strong"
          style={{ insetInlineStart: `${((mark - minValue) / extent) * 100}%` }}
        />
      ))}
      {fine && lowest < 1 && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full mt-[3px] h-[3px]">
            {MARKS.map((i) => (
              <Mark key={i} i={i} at={at} span={span} unit={unit} glow={cue} reduce={reduce} flip={flip} />
            ))}
          </div>
          <Needle at={at} glow={cue} flip={flip} />
        </>
      )}
      {state.values.map((_, index) => (
        <SliderThumb
          key={index}
          index={index}
          data-thumb={index}
          aria-label={range ? thumbLabels[index] : undefined}
          className={cn(
            "top-1/2 cursor-grab outline-none data-[dragging]:cursor-grabbing data-[disabled]:cursor-not-allowed",
            s.thumbClass,
          )}
        >
          {({ isDragging, isFocusVisible }) => (
            <>
              <span
                className={cn(
                  "block size-full rounded-full border border-border-strong bg-white shadow-sm",
                  "ink:border-brand ink:bg-brand-foreground",
                  "transition-[scale,box-shadow] duration-150 ease-settle",
                  (isDragging || isFocusVisible) && "scale-110 ring-[4px] ring-ring",
                )}
              />
              <AnimatePresence>
                {isDragging && (
                  <span className="pointer-events-none absolute bottom-full left-1/2 mb-2.5 -translate-x-1/2">
                    <motion.span
                      className="block origin-bottom rounded-md bg-primary px-1.5 py-0.5 text-xs whitespace-nowrap text-primary-foreground tabular-nums shadow-sm"
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1, transition: reduce ? { duration: 0.12 } : SETTLE }}
                      exit={{ opacity: 0, y: reduce ? 0 : 2, transition: { duration: 0.12, ease: "easeOut" } }}
                    >
                      {state.getThumbValueLabel(index)}
                    </motion.span>
                  </span>
                )}
              </AnimatePresence>
            </>
          )}
        </SliderThumb>
      ))}
    </SliderTrack>
  );
}

function Needle({ at, glow, flip }: { at: MotionValue<number>; glow: MotionValue<number>; flip: boolean }) {
  const x = useTransform(at, (v) => Math.round(v - 0.5) * (flip ? -1 : 1));
  return (
    <motion.span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-full h-2 w-px rounded-full bg-brand",
        flip ? "right-0" : "left-0",
      )}
      style={{ x, opacity: glow }}
    />
  );
}

interface MarkProps {
  i: number;
  at: MotionValue<number>;
  span: MotionValue<number>;
  unit: number;
  glow: MotionValue<number>;
  reduce: boolean;
  flip: boolean;
}

function Mark({ i, at, span, unit, glow, reduce, flip }: MarkProps) {
  const spot = useTransform(() => {
    const g = graduation(span.get() * unit);
    return (Math.floor(at.get() / g) + i) * g;
  });
  const x = useTransform(spot, (p) => Math.round(p - 0.5) * (flip ? -1 : 1));
  const opacity = useTransform(() => {
    const p = spot.get();
    const a = at.get();
    const s = span.get();
    const c = glow.get();
    const g = graduation(s * unit);
    const u = (p - a) / (Math.max(26, g * 1.6) * (reduce ? 1 : 0.4 + 0.6 * c));
    if (p < -0.5 || p > s + 0.5 || Math.abs(u) >= 1) return 0;
    return c * (1 - u * u) ** 2;
  });
  return (
    <motion.span
      className={cn("absolute top-0 h-full w-px rounded-full bg-brand", flip ? "right-0" : "left-0")}
      style={{ x, opacity }}
    />
  );
}

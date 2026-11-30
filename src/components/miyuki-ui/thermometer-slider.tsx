"use client";

import {
  animate,
  type MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type SyntheticEvent,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  composeRenderProps,
  Label,
  Slider,
  SliderOutput,
  type SliderProps,
  SliderStateContext,
  SliderThumb,
  SliderTrack,
  useLocale,
} from "react-aria-components";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type ThermometerSliderOrientation = "vertical" | "horizontal";

export interface ThermometerSliderProps extends Omit<SliderProps<number>, "children" | "orientation"> {
  label?: ReactNode;
  unit?: string;
  orientation?: ThermometerSliderOrientation;
  length?: number;
  coldColor?: string;
  warmColor?: string;
  fine?: boolean | number;
  ref?: Ref<HTMLDivElement>;
}

const TUBE = 9;
const BORE = 3.5;
const CAP = 12;
const NECK = 12;
const BULB = 16;
const HIT = 36;
const FILLET = 3;
const LIQUID = { stiffness: 280, damping: 22, mass: 1 };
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

const minus = (text: string) => text.replace(/-/g, "−");

function decimalsOf(step: number) {
  const text = String(step);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

function niceStep(range: number, slots: number) {
  for (const base of [1, 2, 2.5, 5]) {
    for (let exp = -2; exp <= 4; exp++) {
      const step = base * 10 ** exp;
      if (range / step <= slots) return step;
    }
  }
  return range;
}

function scale(min: number, max: number, length: number) {
  const range = max - min || 1;
  const major = niceStep(range, Math.max(2, Math.floor(length / 34)));
  const px = (length / range) * major;
  const minor = px / 5 >= 5 ? major / 5 : px / 2 >= 5 ? major / 2 : major;
  const ticks: { value: number; major: boolean }[] = [];
  const first = Math.ceil(min / minor - 1e-9) * minor;
  for (let v = first; v <= max + 1e-9; v += minor) {
    const value = Math.round(v * 1e6) / 1e6;
    ticks.push({ value, major: Math.abs(value / major - Math.round(value / major)) < 1e-6 });
  }
  return ticks;
}

function glassPath(length: number) {
  const cy = length + NECK + BULB;
  const join = cy - Math.sqrt(BULB * BULB - TUBE * TUBE);
  const fx = TUBE + FILLET;
  const fy = cy - Math.sqrt(BULB * BULB - fx * fx);
  const top = -CAP;
  return (
    `M ${-TUBE} ${top + TUBE} A ${TUBE} ${TUBE} 0 0 1 ${TUBE} ${top + TUBE} V ${join - 5} ` +
    `Q ${TUBE} ${join} ${fx} ${fy} A ${BULB} ${BULB} 0 1 1 ${-fx} ${fy} Q ${-TUBE} ${join} ${-TUBE} ${join - 5} Z`
  );
}

function unitFormat(unit: string, decimals: number): Intl.NumberFormatOptions {
  const digits = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  if (unit === "°C") return { style: "unit", unit: "celsius", ...digits };
  if (unit === "°F") return { style: "unit", unit: "fahrenheit", ...digits };
  return digits;
}

export function ThermometerSlider({
  label,
  unit = "°C",
  orientation = "vertical",
  length,
  minValue = -30,
  maxValue = 40,
  step = 1,
  coldColor = "var(--brand)",
  warmColor = "var(--chart-5)",
  fine = true,
  formatOptions,
  className,
  style,
  ...props
}: ThermometerSliderProps) {
  const vertical = orientation === "vertical";
  const lowest = fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine));
  const decimals = decimalsOf(step);

  return (
    <Slider
      {...props}
      orientation={orientation}
      minValue={minValue}
      maxValue={maxValue}
      step={step}
      formatOptions={formatOptions ?? unitFormat(unit, decimals)}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/thermometer flex flex-col gap-2 data-[disabled]:opacity-50",
          "[--miyuki-thermometer-slider-mid:color-mix(in_oklab,var(--muted-foreground)_78%,var(--card))]",
          "[--miyuki-thermometer-slider-glint:rgb(255_255_255/0.9)] dark:[--miyuki-thermometer-slider-glint:rgb(255_255_255/0.2)]",
          "dark:[--miyuki-thermometer-slider-mid:color-mix(in_oklab,var(--muted-foreground)_92%,var(--card))]",
          vertical ? "w-fit" : "w-full",
          cls,
        ),
      )}
      style={composeRenderProps(
        style,
        (s) =>
          ({
            "--miyuki-thermometer-slider-cold": coldColor,
            "--miyuki-thermometer-slider-warm": warmColor,
            ...s,
          }) as CSSProperties,
      )}
    >
      {label != null && <Label className="text-sm font-medium text-foreground">{label}</Label>}
      <div
        className="relative"
        style={
          vertical
            ? { paddingTop: CAP + 4, paddingBottom: NECK + BULB * 2 + 4, paddingLeft: 30, paddingRight: 76 }
            : { paddingLeft: NECK + BULB * 2 + 4, paddingRight: CAP + 14, paddingTop: 22, paddingBottom: 20 }
        }
      >
        <Instrument
          vertical={vertical}
          length={length}
          minValue={minValue}
          maxValue={maxValue}
          lowest={lowest}
          format={(v) => `${minus(v.toFixed(decimals))} ${unit}`.trim()}
        />
      </div>
    </Slider>
  );
}

interface InstrumentProps {
  vertical: boolean;
  length?: number;
  minValue: number;
  maxValue: number;
  lowest: number;
  format: (value: number) => string;
}

function Instrument({ vertical, length, minValue, maxValue, lowest, format }: InstrumentProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(length ?? (vertical ? 200 : 260));
  const L = vertical ? (length ?? 200) : (length ?? measured);
  const state = useContext(SliderStateContext);
  const { direction } = useLocale();
  const flip = !vertical && direction === "rtl";
  const grip = useRef<{ id: number; last: number; pos: number; t: number; log: number[] } | null>(null);
  const { cue, light, wait, judge } = useCue(lowest);

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!state || state.isDisabled || grip.current) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey)) return;
    const el = event.currentTarget;
    const r = el.getBoundingClientRect();
    const size = vertical ? r.height : r.width;
    if (!size) return;
    event.stopPropagation();
    event.preventDefault();
    const onThumb = (event.target as Element).closest("[data-thumb]");
    let pos = state.getThumbPercent(0);
    if (!onThumb) {
      const p = Math.min(1, Math.max(0, vertical ? (event.clientY - r.top) / size : (event.clientX - r.left) / size));
      pos = vertical || flip ? 1 - p : p;
    }
    el.setPointerCapture(event.pointerId);
    state.setFocusedThumb(0);
    state.setThumbDragging(0, true);
    if (!onThumb) state.setThumbPercent(0, pos);
    grip.current = {
      id: event.pointerId,
      last: vertical ? event.clientY : event.clientX,
      pos,
      t: event.timeStamp,
      log: [],
    };
    wait();
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || !state || g.id !== event.pointerId) return;
    const el = event.currentTarget;
    const r = el.getBoundingClientRect();
    const size = vertical ? r.height : r.width;
    const here = vertical ? event.clientY : event.clientX;
    const moved = vertical ? g.last - here : (here - g.last) * (flip ? -1 : 1);
    g.last = here;
    if (!moved || !size) return;
    const k = size / Math.max(1, vertical ? el.offsetHeight : el.offsetWidth);
    const { avg, quick } = pace(g.log, event.timeStamp, Math.abs(moved) / k, event.timeStamp - g.t);
    g.t = event.timeStamp;
    g.pos = advance(g.pos, moved / size, pointerGain(quick, lowest), 0, 1);
    state.setThumbPercent(0, Math.min(1, Math.max(0, g.pos)));
    judge(avg, quick);
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    state?.setThumbDragging(0, false);
    light(false);
  };

  const hold = (event: SyntheticEvent) => {
    if (grip.current) event.stopPropagation();
  };

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (vertical || length != null || !el || typeof ResizeObserver === "undefined") return;
    setMeasured(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setMeasured(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [vertical, length]);

  return (
    <SliderTrack
      ref={trackRef}
      className={cn("relative touch-none", vertical ? "w-9" : "h-9 w-full min-w-40")}
      style={vertical ? { height: L } : undefined}
      {...(lowest < 1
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
      {({ state: s }) => (
        <Column
          vertical={vertical}
          L={L}
          value={s.values[0]}
          minValue={minValue}
          maxValue={maxValue}
          unit={lowest < 1 ? s.step / (maxValue - minValue || 1) : 0}
          glow={cue}
          format={format}
        />
      )}
    </SliderTrack>
  );
}

interface ColumnProps {
  vertical: boolean;
  L: number;
  value: number;
  minValue: number;
  maxValue: number;
  unit: number;
  glow: MotionValue<number>;
  format: (value: number) => string;
}

function Column({ vertical, L, value, minValue, maxValue, unit, glow, format }: ColumnProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduce = useReducedMotion();
  const range = maxValue - minValue || 1;
  const fraction = Math.min(1, Math.max(0, (value - minValue) / range));
  const spring = useSpring(fraction, LIQUID);
  const velocity = useVelocity(spring);
  const span = useMotionValue(L);
  const spot = useMotionValue(fraction);
  const at = useTransform(() => spot.get() * span.get());

  useLayoutEffect(() => {
    span.set(Math.max(1, L));
    spot.set(fraction);
  }, [L, fraction, span, spot]);

  useEffect(() => {
    if (reduce) spring.jump(fraction);
    else spring.set(fraction);
  }, [fraction, reduce, spring]);

  const cy = L + NECK + BULB;
  const ceiling = -CAP + BORE + 2;
  const level = (f: number) => Math.max(ceiling, (1 - f) * L);

  const liquid = useTransform([spring, velocity], ([f, v]: number[]) => {
    const top = level(f);
    const lift = Math.max(-2.6, Math.min(2.6, (v * L) / 420));
    const dip = 1.1 - lift;
    return `M ${-BORE} ${top} Q 0 ${top + dip * 2} ${BORE} ${top} V ${cy} H ${-BORE} Z`;
  });
  const rim = useTransform([spring, velocity], ([f, v]: number[]) => {
    const top = level(f);
    const lift = Math.max(-2.6, Math.min(2.6, (v * L) / 420));
    const dip = 1.1 - lift;
    return `M ${-BORE + 0.6} ${top + 0.5} Q 0 ${top + dip * 2 + 0.5} ${BORE - 0.6} ${top + 0.5}`;
  });
  const along = useTransform(spring, (f) => (vertical ? level(f) : L - level(f)));

  const ticks = scale(minValue, maxValue, L);
  const placeTick = (v: number) => ((v - minValue) / range) * L;
  const mid = HIT / 2;
  const frame = vertical ? `translate(${mid} 0)` : `matrix(0 -1 -1 0 ${L} ${mid})`;
  const shine = vertical ? -1 : 1;

  return (
    <>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient
            id={`${id}-sheen`}
            gradientUnits="userSpaceOnUse"
            x1={BORE * shine}
            x2={-BORE * shine}
            y1="0"
            y2="0"
          >
            <stop offset="0" stopColor="white" stopOpacity="0.1" />
            <stop offset="0.28" stopColor="white" stopOpacity="0.42" />
            <stop offset="0.6" stopColor="white" stopOpacity="0" />
            <stop offset="1" stopColor="black" stopOpacity="0.16" />
          </linearGradient>
          <radialGradient
            id={`${id}-bulb`}
            cx={vertical ? 0.34 : 0.66}
            cy={vertical ? 0.32 : 0.68}
            fx={vertical ? 0.34 : 0.66}
            fy={vertical ? 0.32 : 0.68}
            r="0.8"
          >
            <stop offset="0" stopColor="white" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="white" stopOpacity="0.08" />
            <stop offset="1" stopColor="black" stopOpacity="0.2" />
          </radialGradient>
          <linearGradient id={`${id}-liquid`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={L} y2={0}>
            {[0, 0.25, 0.5, 0.75, 1].map((offset) => (
              <stop
                key={offset}
                offset={offset}
                style={{
                  stopColor:
                    offset === 0.5
                      ? "var(--miyuki-thermometer-slider-mid)"
                      : `color-mix(in oklab, var(--miyuki-thermometer-slider-${offset < 0.5 ? "cold" : "warm"}) ${Math.abs(offset - 0.5) * 200}%, var(--miyuki-thermometer-slider-mid))`,
                }}
              />
            ))}
          </linearGradient>
          <linearGradient id={`${id}-glass`} gradientUnits="userSpaceOnUse" x1={-TUBE} x2={TUBE} y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--brand) 10%, var(--card))" }} />
            <stop offset="0.45" style={{ stopColor: "var(--card)" }} />
            <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--brand) 14%, var(--card))" }} />
          </linearGradient>
        </defs>
        <g transform={frame}>
          <path
            d={glassPath(L)}
            fill="none"
            strokeWidth={6}
            className="stroke-ring opacity-0 transition-opacity duration-150 ease-settle group-has-[[data-focus-visible]]/thermometer:opacity-100"
          />
          <path
            d={glassPath(L)}
            fill={`url(#${id}-glass)`}
            strokeWidth={1}
            style={{ stroke: "color-mix(in oklab, var(--border-strong) 70%, var(--muted-foreground))" }}
          />
          <rect
            x={-BORE}
            y={-CAP + 4}
            width={BORE * 2}
            height={cy - (-CAP + 4)}
            rx={BORE}
            style={{ fill: "color-mix(in oklab, var(--border) 70%, var(--card))" }}
          />
          {ticks.map((t) => {
            const y = L - placeTick(t.value);
            return (
              <line
                key={t.value}
                x1={-TUBE - 3}
                x2={-TUBE - (t.major ? 10 : 6)}
                y1={y}
                y2={y}
                strokeWidth={1}
                strokeLinecap="round"
                className="stroke-muted-foreground"
                opacity={t.major ? 0.85 : 0.4}
              />
            );
          })}
          <circle cx={0} cy={cy} r={BULB - 3.5} style={{ fill: "var(--miyuki-thermometer-slider-cold)" }} />
          <motion.path d={liquid} fill={`url(#${id}-liquid)`} />
          <motion.path d={liquid} fill={`url(#${id}-sheen)`} />
          <motion.path
            d={rim}
            fill="none"
            stroke="white"
            strokeOpacity={0.55}
            strokeWidth={0.9}
            strokeLinecap="round"
          />
          <circle cx={0} cy={cy} r={BULB - 3.5} fill={`url(#${id}-bulb)`} />
          <rect
            x={shine * (TUBE - 3.4) - 0.9}
            y={-CAP + 5}
            width={1.8}
            height={L + CAP + NECK - 4}
            rx={0.9}
            style={{ fill: "var(--miyuki-thermometer-slider-glint)" }}
          />
          <path
            d={
              vertical
                ? `M -10.5 ${cy - 5} A 11.6 11.6 0 0 1 -4 ${cy - 10.6}`
                : `M 5 ${cy + 10.5} A 11.6 11.6 0 0 0 10.6 ${cy + 4}`
            }
            fill="none"
            strokeWidth={1.8}
            strokeLinecap="round"
            style={{ stroke: "var(--miyuki-thermometer-slider-glint)" }}
          />
        </g>
        <g className="fill-muted-foreground" style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}>
          {ticks
            .filter((t) => t.major)
            .map((t) => {
              const s = placeTick(t.value);
              return vertical ? (
                <text key={t.value} x={mid - TUBE - 14} y={L - s} dy="0.34em" textAnchor="end">
                  {minus(String(t.value))}
                </text>
              ) : (
                <text key={t.value} x={s} y={mid + TUBE + 21} textAnchor="middle">
                  {minus(String(t.value))}
                </text>
              );
            })}
        </g>
      </svg>
      {unit > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={
            vertical
              ? { left: mid + TUBE + 2, top: 0, width: 3, height: L }
              : { top: mid - TUBE - 5, left: 0, height: 3, width: L }
          }
        >
          {MARKS.map((i) => (
            <Mark key={i} i={i} at={at} span={span} unit={unit} glow={glow} reduce={!!reduce} vertical={vertical} />
          ))}
        </div>
      )}
      <motion.div
        className="pointer-events-none absolute top-0 left-0"
        style={vertical ? { y: along, x: mid + TUBE + 4 } : { x: along, y: mid - TUBE - 6 }}
      >
        <div
          className={cn(
            "flex items-center",
            vertical ? "-translate-y-1/2 gap-1.5" : "-translate-x-1/2 -translate-y-full flex-col-reverse gap-0.5",
          )}
        >
          <span
            aria-hidden="true"
            className={cn("shrink-0 rounded-full bg-border-strong", vertical ? "h-px w-2.5" : "h-1.5 w-px")}
          />
          <SliderOutput className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
            {({ state }) => format(state.values[0])}
          </SliderOutput>
        </div>
      </motion.div>
      <SliderThumb
        data-thumb=""
        className={cn(
          "cursor-grab rounded-full outline-none data-[dragging]:cursor-grabbing",
          vertical ? "left-1/2 h-6 w-9" : "top-1/2 h-9 w-6",
        )}
      />
    </>
  );
}

interface MarkProps {
  i: number;
  at: MotionValue<number>;
  span: MotionValue<number>;
  unit: number;
  glow: MotionValue<number>;
  reduce: boolean;
  vertical: boolean;
}

function Mark({ i, at, span, unit, glow, reduce, vertical }: MarkProps) {
  const spot = useTransform(() => {
    const g = graduation(span.get() * unit);
    return (Math.floor(at.get() / g) + i) * g;
  });
  const shift = useTransform(spot, (p) => Math.round(p - 0.5) * (vertical ? -1 : 1));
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
      className={cn(
        "absolute rounded-full bg-brand",
        vertical ? "bottom-0 left-0 h-px w-full" : "top-0 left-0 h-full w-px",
      )}
      style={vertical ? { y: shift, opacity } : { x: shift, opacity }}
    />
  );
}

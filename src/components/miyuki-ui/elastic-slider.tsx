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
  type KeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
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
  type SliderRenderProps,
  SliderThumb,
  SliderTrack,
  useLocale,
} from "react-aria-components";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const HOLD = { type: "spring", stiffness: 1400, damping: 70 } as const;
const TRAVEL = { type: "spring", stiffness: 380, damping: 24 } as const;
const WOBBLE = { stiffness: 420, damping: 13 } as const;
const RECOIL = { stiffness: 320, damping: 16 } as const;
const BAND = 44;
const LEAN = 2600;
const UP = ["ArrowRight", "ArrowUp", "PageUp", "End"];
const DOWN = ["ArrowLeft", "ArrowDown", "PageDown", "Home"];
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

function graduation(px: number) {
  if (!(px > 0)) return 6;
  for (let i = 0; i < 30; i++) {
    const g = px * NICE[i % 3] * 10 ** Math.floor(i / 3);
    if (g >= 4) return g;
  }
  return px;
}

function rubber(over: number) {
  const a = Math.abs(over);
  return Math.sign(over) * BAND * (1 - 1 / ((a * 0.55) / BAND + 1));
}

export type ElasticSliderVariant = "thumb" | "bar";

export interface ElasticSliderProps extends Omit<SliderProps<number>, "children"> {
  label?: ReactNode;
  variant?: ElasticSliderVariant;
  ticks?: number;
  showValue?: boolean;
  fine?: boolean | number;
}

export function ElasticSlider({
  label,
  variant = "thumb",
  ticks = 10,
  showValue,
  fine = true,
  orientation = "horizontal",
  className,
  ...props
}: ElasticSliderProps) {
  const vertical = orientation === "vertical";
  const output = showValue ?? variant === "bar";
  return (
    <Slider
      {...props}
      orientation={orientation}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/elastic flex gap-2 data-[disabled]:opacity-50",
          vertical ? "h-56 w-max flex-col items-center" : "w-full flex-col",
          cls,
        ),
      )}
    >
      {({ state }) => (
        <>
          {(label != null || output) && (
            <div className={cn("flex gap-x-4", vertical ? "flex-col items-center" : "items-baseline justify-between")}>
              {label != null ? <Label className="text-sm font-medium text-foreground">{label}</Label> : <span />}
              {output && <SliderOutput className="text-sm text-muted-foreground tabular-nums" />}
            </div>
          )}
          <Body
            state={state}
            t={state.getThumbPercent(0)}
            text={state.getThumbValueLabel(0)}
            dragging={state.isThumbDragging(0)}
            disabled={state.isDisabled}
            vertical={vertical}
            variant={variant}
            ticks={ticks}
            lowest={fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine))}
          />
        </>
      )}
    </Slider>
  );
}

interface BodyProps {
  state: SliderRenderProps["state"];
  t: number;
  text: string;
  dragging: boolean;
  disabled: boolean;
  vertical: boolean;
  variant: ElasticSliderVariant;
  ticks: number;
  lowest: number;
}

function Body({ state, t, text, dragging, disabled, vertical, variant, ticks, lowest }: BodyProps) {
  const reduce = useReducedMotion() ?? false;
  const { direction } = useLocale();
  const [rtl, setRtl] = useState(direction === "rtl");
  const flip = !vertical && rtl;
  const box = useRef<HTMLDivElement>(null);
  const held = useRef<{ id: number; last: number; from: number; pos: number; t: number; log: number[] } | null>(null);
  const lit = useRef(false);
  const hush = useRef(0);
  const cue = useMotionValue(0);
  const span = useMotionValue(1);
  const shown = useMotionValue(t);
  const speed = useVelocity(shown);
  const lean = useTransform(() => (reduce ? 0 : Math.max(-0.3, Math.min(0.3, (speed.get() * span.get()) / LEAN))));
  const stretch = useSpring(lean, WOBBLE);
  const pull = useSpring(0, RECOIL);
  const swell = useSpring(1, WOBBLE);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => span.set(Math.max(1, vertical ? el.offsetHeight : el.offsetWidth));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [vertical, span]);

  useEffect(() => {
    if (reduce) shown.jump(t);
    else animate(shown, t, dragging ? HOLD : TRAVEL);
  }, [t, dragging, reduce, shown]);

  useEffect(() => {
    swell.set(dragging && !reduce ? 1.05 : 1);
  }, [dragging, reduce, swell]);

  useEffect(() => () => window.clearTimeout(hush.current), []);

  useLayoutEffect(() => {
    if (box.current) setRtl(getComputedStyle(box.current).direction === "rtl");
  }, []);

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
    const el = box.current;
    if (disabled || event.button !== 0 || !el || held.current) return;
    event.preventDefault();
    el.setPointerCapture(event.pointerId);
    el.querySelector("input")?.focus({ preventScroll: true });
    const dir = getComputedStyle(el).direction === "rtl";
    if (dir !== rtl) setRtl(dir);
    held.current = {
      id: event.pointerId,
      last: vertical ? event.clientY : event.clientX,
      from: state.getThumbPercent(0),
      pos: state.getThumbPercent(0),
      t: event.timeStamp,
      log: [],
    };
    state.setThumbDragging(0, true);
    wait();
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const grip = held.current;
    const el = box.current;
    if (!grip || grip.id !== event.pointerId || !el) return;
    const r = el.getBoundingClientRect();
    const length = vertical ? r.height : r.width;
    const here = vertical ? event.clientY : event.clientX;
    const moved = vertical ? grip.last - here : (here - grip.last) * (flip ? -1 : 1);
    grip.last = here;
    if (!moved || !length) return;
    const k = length / Math.max(1, vertical ? el.offsetHeight : el.offsetWidth);
    const { avg, quick } = pace(grip.log, event.timeStamp, Math.abs(moved) / k, event.timeStamp - grip.t);
    grip.t = event.timeStamp;
    grip.pos += (moved / length) * (lowest < 1 ? pointerGain(quick, lowest) : 1);
    const raw = grip.pos;
    if (lowest < 1) {
      light(lit.current ? avg < 170 && quick < 260 : quick < 130);
      wait();
    }
    state.setThumbPercent(0, Math.max(0, Math.min(1, raw)));
    if (reduce) return;
    const over = raw < 0 ? raw : raw > 1 ? raw - 1 : 0;
    pull.jump(rubber(over * span.get()));
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const grip = held.current;
    if (!grip || grip.id !== event.pointerId) return;
    held.current = null;
    if (event.type === "pointercancel") state.setThumbPercent(0, grip.from);
    state.setThumbDragging(0, false);
    pull.set(0);
    light(false);
  };

  const grab = {
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerUp: onUp,
    onPointerCancel: onUp,
  };
  const pan = vertical ? "touch-pan-x" : "touch-pan-y";
  const feel = disabled ? "cursor-not-allowed" : dragging ? "cursor-grabbing" : "cursor-grab";

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const raise = sideways ? (event.key === "ArrowRight") !== flip : UP.includes(event.key);
    const lower = sideways ? !raise : DOWN.includes(event.key);
    if (sideways && flip !== (!vertical && direction === "rtl")) {
      event.preventDefault();
      event.stopPropagation();
      state.setThumbDragging(0, true);
      if (raise) state.incrementThumb(0);
      else state.decrementThumb(0);
      state.setThumbDragging(0, false);
    }
    if (reduce) return;
    const wall = t >= 1 && raise ? 1 : t <= 0 && lower ? -1 : 0;
    if (!wall) return;
    pull.jump(wall * 9);
    pull.set(0);
  };

  const side = flip ? -1 : 1;
  const unit = state.step / Math.max(1e-9, state.getThumbMaxValue(0) - state.getThumbMinValue(0));
  const at = useTransform(() => shown.get() * span.get() + pull.get());
  const fill = useTransform(shown, (v) => Math.max(0, Math.min(1, v)));
  const long = useTransform(() => 1 + Math.abs(pull.get()) / span.get());
  const shift = useTransform(() => Math.min(pull.get(), 0));
  const x = useTransform(at, (v) => (vertical ? 0 : v * side));
  const y = useTransform(at, (v) => (vertical ? -v : 0));
  const shiftX = useTransform(shift, (v) => (vertical ? 0 : v * side));
  const shiftY = useTransform(shift, (v) => (vertical ? -v : 0));
  const tip = useTransform(() => (variant === "bar" ? fill.get() : shown.get()) * span.get());
  const index = useTransform(tip, (v) => Math.round(v - 0.5) * (vertical ? -1 : side));
  const glow = useTransform(() => cue.get() * (1 - Math.min(1, Math.abs(pull.get()) / 6)));
  const ruler = lowest < 1 && (
    <Ruler
      vertical={vertical}
      flip={flip}
      at={tip}
      span={span}
      unit={unit}
      glow={glow}
      reduce={reduce}
      className={
        variant === "bar"
          ? vertical
            ? "inset-y-0 left-full ml-1.5 w-[3px]"
            : "inset-x-0 top-full mt-1.5 h-[3px]"
          : vertical
            ? "inset-y-0 left-[50px] w-[3px]"
            : "inset-x-0 top-[34px] h-[3px]"
      }
    />
  );

  const track = (
    <SliderTrack className="pointer-events-none size-full">
      <SliderThumb className={cn("size-9 outline-none", vertical ? "left-1/2" : "top-1/2")} />
    </SliderTrack>
  );

  if (variant === "bar") {
    return (
      <div
        ref={box}
        {...grab}
        onKeyDownCapture={onKey}
        className={cn("relative", pan, feel, vertical ? "min-h-0 w-12 flex-1" : "h-11 w-full")}
      >
        {track}
        <Bar
          vertical={vertical}
          flip={flip}
          fill={fill}
          long={long}
          pull={pull}
          swell={swell}
          shiftX={shiftX}
          shiftY={shiftY}
        />
        {ruler}
      </div>
    );
  }

  return (
    <div
      ref={box}
      {...grab}
      onKeyDownCapture={onKey}
      className={cn("relative", pan, feel, vertical ? "my-3.5 min-h-0 w-16 flex-1" : "mx-[22px] h-10")}
    >
      {track}
      <motion.div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute rounded-full bg-muted inset-ring inset-ring-border",
          vertical ? "inset-y-0 left-[20px] w-1 origin-bottom" : "inset-x-0 top-3 h-1 origin-left rtl:origin-right",
        )}
        style={vertical ? { y: shiftY, scaleY: long } : { x: shiftX, scaleX: long }}
      >
        <motion.div
          className={cn("size-full rounded-full bg-brand", vertical ? "origin-bottom" : "origin-left rtl:origin-right")}
          style={vertical ? { scaleY: fill } : { scaleX: fill }}
        />
      </motion.div>
      {ticks > 0 && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute flex justify-between",
            vertical ? "inset-y-0 left-[50px] flex-col-reverse" : "inset-x-0 top-[34px]",
          )}
        >
          {Array.from({ length: ticks + 1 }, (_, i) => (
            <span
              key={String(i)}
              className={cn(
                "rounded-full bg-border-strong",
                vertical ? "h-px" : "w-px",
                i === 0 || i === ticks || i * 2 === ticks
                  ? vertical
                    ? "w-2 bg-muted-foreground/70"
                    : "h-2 bg-muted-foreground/70"
                  : vertical
                    ? "w-1"
                    : "h-1",
              )}
            />
          ))}
        </div>
      )}
      {ruler}
      {lowest < 1 && (
        <motion.span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute rounded-full bg-brand",
            vertical ? "bottom-0 left-[45px] h-px w-[8px]" : cn("top-[30px] h-[8px] w-px", flip ? "right-0" : "left-0"),
          )}
          style={vertical ? { y: index, opacity: glow } : { x: index, opacity: glow }}
        />
      )}
      <Thumb vertical={vertical} x={x} y={y} stretch={stretch} pull={pull} swell={swell} dragging={dragging}>
        {text}
      </Thumb>
    </div>
  );
}

interface ThumbProps {
  vertical: boolean;
  x: MotionValue<number>;
  y: MotionValue<number>;
  stretch: MotionValue<number>;
  pull: MotionValue<number>;
  swell: MotionValue<number>;
  dragging: boolean;
  children: ReactNode;
}

function Thumb({ vertical, x, y, stretch, pull, swell, dragging, children }: ThumbProps) {
  const give = useTransform(() => Math.abs(stretch.get()) + Math.abs(pull.get()) / 80);
  const along = useTransform(() => (1 + give.get()) * swell.get());
  const across = useTransform(() => (1 - give.get() * 0.4) * swell.get());
  const lag = useTransform(stretch, (v) => -v * 10);
  const rise = useTransform(stretch, (v) => v * 10);
  return (
    <motion.div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute h-7 w-11",
        vertical
          ? "bottom-0 left-0 -mb-3.5"
          : "top-0 left-0 -ml-[22px] rtl:right-0 rtl:left-auto rtl:-mr-[22px] rtl:ml-0",
      )}
      style={{ x, y }}
    >
      <motion.span
        className={cn(
          "absolute inset-0 rounded-full border bg-card transition-[border-color,box-shadow] duration-150",
          "group-has-[[data-focus-visible]]/elastic:ring-[3px] group-has-[[data-focus-visible]]/elastic:ring-ring",
          dragging ? "border-brand shadow-md" : "border-border-strong shadow-sm",
        )}
        style={vertical ? { scaleY: along, scaleX: across, y: rise } : { scaleX: along, scaleY: across, x: lag }}
      />
      <span className="relative flex size-full items-center justify-center text-[13px] font-medium text-foreground tabular-nums">
        {children}
      </span>
    </motion.div>
  );
}

interface BarProps {
  vertical: boolean;
  flip: boolean;
  fill: MotionValue<number>;
  long: MotionValue<number>;
  pull: MotionValue<number>;
  swell: MotionValue<number>;
  shiftX: MotionValue<number>;
  shiftY: MotionValue<number>;
}

function Bar({ vertical, flip, fill, long, pull, swell, shiftX, shiftY }: BarProps) {
  const thin = useTransform(() => (1 - (Math.abs(pull.get()) / 160) * 0.9) * swell.get());
  const edge = useTransform(fill, (v) => `${v * 100}%`);
  return (
    <motion.div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-clip rounded-[14px] bg-muted inset-ring inset-ring-border",
        "group-has-[[data-focus-visible]]/elastic:ring-[3px] group-has-[[data-focus-visible]]/elastic:ring-ring",
        vertical ? "origin-bottom" : flip ? "origin-right" : "origin-left",
      )}
      style={vertical ? { y: shiftY, scaleY: long, scaleX: thin } : { x: shiftX, scaleX: long, scaleY: thin }}
    >
      <motion.div
        className={cn("absolute inset-0 bg-brand", vertical ? "origin-bottom" : flip ? "origin-right" : "origin-left")}
        style={vertical ? { scaleY: fill } : { scaleX: fill }}
      />
      <motion.span
        className={cn(
          "absolute rounded-full bg-brand-foreground/80",
          vertical ? "left-1/2 -ml-2 mb-1.5 h-0.5 w-4" : "top-1/2 -mt-2 h-4 w-0.5",
          !vertical && (flip ? "-mr-2" : "-ml-2"),
        )}
        style={vertical ? { bottom: edge, y: 10 } : flip ? { right: edge } : { left: edge }}
      />
    </motion.div>
  );
}

interface RulerProps {
  vertical: boolean;
  flip: boolean;
  at: MotionValue<number>;
  span: MotionValue<number>;
  unit: number;
  glow: MotionValue<number>;
  reduce: boolean;
}

function Ruler({ className, ...rest }: RulerProps & { className: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute", className)}>
      {MARKS.map((i) => (
        <Mark key={i} i={i} {...rest} />
      ))}
    </div>
  );
}

function Mark({ i, vertical, flip, at, span, unit, glow, reduce }: RulerProps & { i: number }) {
  const spot = useTransform(() => {
    const g = graduation(span.get() * unit);
    return (Math.floor(at.get() / g) + i) * g;
  });
  const shift = useTransform(spot, (p) => Math.round(p - 0.5) * (vertical || flip ? -1 : 1));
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
        vertical ? "bottom-0 left-0 h-px w-full" : cn("top-0 h-full w-px", flip ? "right-0" : "left-0"),
      )}
      style={vertical ? { y: shift, opacity } : { x: shift, opacity }}
    />
  );
}

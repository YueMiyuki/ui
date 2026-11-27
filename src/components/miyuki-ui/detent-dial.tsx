"use client";

import { animate, type MotionValue, motion, useMotionValue, useReducedMotion } from "motion/react";
import {
  type KeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  composeRenderProps,
  Label,
  Slider,
  type SliderProps,
  type SliderRenderProps,
  SliderThumb,
  SliderTrack,
  useLocale,
} from "react-aria-components";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

type SliderState = SliderRenderProps["state"];

const SWEEP = 270;
const START = -135;
const SNAP = { type: "spring", stiffness: 900, damping: 24, mass: 1 } as const;
const WHEEL = 40;
const PACE = 80;
const HUSH = 160;
const BEZEL = Array.from({ length: 15 }, (_, i) => i - 7);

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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface DetentDialProps extends Omit<SliderProps<number>, "children" | "orientation"> {
  label?: ReactNode;
  size?: number;
  sound?: boolean;
  fine?: boolean | number;
  ref?: Ref<HTMLDivElement>;
}

export function DetentDial({
  label,
  size = 120,
  sound = false,
  fine = true,
  minValue = 0,
  maxValue = 10,
  step = 1,
  formatOptions,
  className,
  ...props
}: DetentDialProps) {
  return (
    <Slider
      {...props}
      minValue={minValue}
      maxValue={maxValue}
      step={step}
      formatOptions={formatOptions}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/dial flex w-fit flex-col items-center gap-2.5 data-[disabled]:opacity-50",
          "[--miyuki-detent-dial-light:color-mix(in_oklab,white_80%,transparent)] [--miyuki-detent-dial-shade:color-mix(in_oklab,var(--brand)_9%,transparent)]",
          "dark:[--miyuki-detent-dial-light:color-mix(in_oklab,white_9%,transparent)] dark:[--miyuki-detent-dial-shade:color-mix(in_oklab,black_30%,transparent)]",
          cls,
        ),
      )}
    >
      {({ state, isDisabled }) => (
        <>
          {label != null && <Label className="text-sm font-medium text-foreground">{label}</Label>}
          <Dial
            state={state}
            isDisabled={isDisabled}
            min={minValue}
            max={maxValue}
            step={step}
            size={Math.max(72, size)}
            sound={sound}
            lowest={fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine))}
            formatOptions={formatOptions}
          />
        </>
      )}
    </Slider>
  );
}

interface DialProps {
  state: SliderState;
  isDisabled: boolean;
  min: number;
  max: number;
  step: number;
  size: number;
  sound: boolean;
  lowest: number;
  formatOptions?: Intl.NumberFormatOptions;
}

function Dial({ state, isDisabled, min, max, step, size, sound, lowest, formatOptions }: DialProps) {
  const reduce = useReducedMotion() === true;
  const { locale } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const count = Math.max(1, Math.round((max - min) / step));
  const pitch = SWEEP / count;
  const value = state.values[0];
  const index = clamp(Math.round((value - min) / step), 0, count);
  const angle = useMotionValue(START + index * pitch);
  const [pressed, setPressed] = useState(false);
  const drag = useRef<{ id: number; last: number; hand: number; index: number; t: number; log: number[] } | null>(null);
  const cue = useMotionValue(0);
  const lit = useRef(false);
  const hush = useRef(0);
  const keyed = useRef(false);
  const shown = useRef(index);
  const audio = useRef<{ ctx: AudioContext; buf: AudioBuffer } | null>(null);
  const waiting = useRef({ timer: 0, idle: 0 });
  const latest = useRef<{
    state: SliderState;
    isDisabled: boolean;
    sound: boolean;
    tick: () => void;
    prime: (early?: boolean) => unknown;
  }>({ state, isDisabled, sound, tick: () => {}, prime: () => null });

  const create = () => {
    waiting.current = { timer: 0, idle: 0 };
    if (!latest.current.sound || audio.current) return;
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const len = Math.max(1, Math.round(ctx.sampleRate * 0.004));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const ring = Math.sin((i / ctx.sampleRate) * 2 * Math.PI * 3400);
      data[i] = ((Math.random() * 2 - 1) * 0.55 + ring * 0.45) * (1 - t) ** 3;
    }
    audio.current = { ctx, buf };
  };

  const prime = (early = false) => {
    if (!latest.current.sound) return;
    const a = audio.current;
    if (a) {
      if (!early && a.ctx.state === "suspended") void a.ctx.resume();
      return;
    }
    if (early && !(navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) return;
    const w = waiting.current;
    window.clearTimeout(w.timer);
    if (w.idle && "cancelIdleCallback" in window) window.cancelIdleCallback(w.idle);
    w.idle = 0;
    w.timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) w.idle = window.requestIdleCallback(create, { timeout: 800 });
      else create();
    }, 450);
  };

  const tick = () => {
    if (!latest.current.sound) return;
    const a = audio.current;
    if (!a) {
      prime();
      return;
    }
    if (a.ctx.state === "suspended") void a.ctx.resume();
    const src = a.ctx.createBufferSource();
    src.buffer = a.buf;
    const gain = a.ctx.createGain();
    gain.gain.value = 0.3;
    src.connect(gain).connect(a.ctx.destination);
    src.start();
  };

  useEffect(() => {
    latest.current = { state, isDisabled, sound, tick, prime };
  });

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

  useEffect(
    () => () => {
      window.clearTimeout(hush.current);
      const w = waiting.current;
      window.clearTimeout(w.timer);
      if (w.idle && "cancelIdleCallback" in window) window.cancelIdleCallback(w.idle);
      void audio.current?.ctx.close();
    },
    [],
  );

  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    if (keyed.current) {
      keyed.current = false;
      latest.current.tick();
    }
    if (drag.current) return;
    const target = START + index * pitch;
    if (reduce) angle.jump(target);
    else animate(angle, target, { ...SNAP, velocity: angle.getVelocity() });
  }, [index, pitch, reduce, angle]);

  useEffect(() => {
    if (drag.current) return;
    angle.jump(START + shown.current * pitch);
  }, [pitch, angle]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let acc = 0;
    let armed = false;
    let timer = 0;
    let pending = { value: Number.NaN, at: 0 };
    const enter = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        armed = true;
        latest.current.prime(true);
      }, 300);
    };
    const leave = () => {
      window.clearTimeout(timer);
      armed = false;
      acc = 0;
    };
    const wheel = (e: WheelEvent) => {
      const { state: s, isDisabled: off, tick: play } = latest.current;
      if (off || (document.activeElement !== inputRef.current && !armed)) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 240 : 1;
      const delta = -(Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : -e.deltaX) * unit;
      const lo = s.getThumbMinValue(0);
      const hi = s.getThumbMaxValue(0);
      let v = e.timeStamp - pending.at < 120 && !Number.isNaN(pending.value) ? pending.value : s.values[0];
      if (delta > 0 ? v >= hi : v <= lo) {
        acc = 0;
        return;
      }
      e.preventDefault();
      latest.current.prime();
      if (Math.sign(delta) !== Math.sign(acc)) acc = 0;
      acc += delta;
      let moves = 0;
      while (Math.abs(acc) >= WHEEL && moves < 4) {
        const up = acc > 0;
        acc -= up ? WHEEL : -WHEEL;
        moves++;
        const next = clamp(v + (up ? s.step : -s.step), lo, hi);
        if (next === v) break;
        v = next;
        pending = { value: v, at: e.timeStamp };
        s.setThumbDragging(0, true);
        s.setThumbValue(0, v);
        s.setThumbDragging(0, false);
        play();
      }
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  const pointerAngle = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const k = el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1;
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    return { deg: (Math.atan2(x, -y) * 180) / Math.PI, r: Math.hypot(x, y) / (k || 1) };
  };

  const follow = (target: number) => {
    if (reduce) angle.jump(target);
    else animate(angle, target, { ...SNAP, velocity: angle.getVelocity() });
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isDisabled || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    prime();
    inputRef.current?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      last: pointerAngle(e).deg,
      hand: START + index * pitch,
      index,
      t: e.timeStamp,
      log: [],
    };
    state.setThumbDragging(0, true);
    setPressed(true);
    wait();
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!audio.current) prime();
    const { deg, r } = pointerAngle(e);
    let delta = deg - d.last;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    d.last = deg;
    if (r < size * 0.08 || !delta) return;
    const { avg, quick } = pace(d.log, e.timeStamp, (Math.abs(delta) * Math.PI * r) / 180, e.timeStamp - d.t);
    d.t = e.timeStamp;
    if (lowest < 1) {
      light(lit.current ? avg < 170 && quick < 260 : quick < 130);
      wait();
    }
    const gain = lowest < 1 ? pointerGain(quick, lowest) : 1;
    d.hand = clamp(d.hand + delta * gain, START - pitch / 2, START + SWEEP + pitch / 2);
    const next = clamp(Math.round((d.hand - START) / pitch), 0, count);
    if (next !== d.index) {
      d.index = next;
      state.setThumbValue(0, min + next * step);
      tick();
    }
    const notch = START + next * pitch;
    follow(reduce ? notch : notch + (d.hand - notch) / 3);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    state.setThumbDragging(0, false);
    setPressed(false);
    light(false);
    follow(START + d.index * pitch);
    if (!audio.current) prime();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"].includes(e.key)) {
      keyed.current = true;
      prime();
    }
  };

  const parts = useMemo(() => {
    try {
      return new Intl.NumberFormat(locale, formatOptions).formatToParts(value);
    } catch {
      return [{ type: "integer", value: String(value) }] as Intl.NumberFormatPart[];
    }
  }, [locale, formatOptions, value]);
  const figure = parts
    .filter((p) => p.type !== "unit" && p.type !== "literal" && p.type !== "percentSign")
    .map((p) => (p.type === "minusSign" ? "−" : p.value))
    .join("");
  const unit = parts
    .filter((p) => p.type === "unit" || p.type === "percentSign")
    .map((p) => p.value)
    .join("");

  const every = Math.ceil((count + 1) / 72);
  const ticks = Array.from({ length: count + 1 }, (_, i) => i).filter(
    (i) => i % every === 0 || i === count || i === index,
  );
  const k = size / 120;
  const c = size / 2;
  const knob = Math.round(size * 0.64);

  return (
    <div
      ref={ref}
      onKeyDown={onKeyDown}
      onFocus={() => prime(true)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={onPointerUp}
      className={cn(
        "relative touch-none select-none",
        isDisabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing",
      )}
      style={{ width: size, height: size }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${size} ${size}`}
        className="pointer-events-none absolute inset-0 size-full"
      >
        {ticks.map((i) => (
          <g key={i} transform={`rotate(${START + i * pitch} ${c} ${c})`}>
            <line
              x1={c}
              x2={c}
              y1={2.5 * k}
              y2={2.5 * k + 12 * k}
              strokeWidth={2.4 * k}
              strokeLinecap="round"
              className={cn(
                "origin-top transition-[stroke,scale] duration-200 ease-settle [transform-box:fill-box] motion-reduce:transition-none",
                i <= index ? "stroke-brand" : "stroke-foreground/20",
                i === index ? "scale-y-100" : "scale-y-[0.6]",
              )}
            />
          </g>
        ))}
        {lowest < 1 && <Bezel angle={angle} cue={cue} pitch={pitch} size={size} knob={knob} reduce={reduce} />}
      </svg>
      <div
        className={cn(
          "absolute rounded-full transition-shadow duration-150 ease-settle",
          pressed ? "shadow-sm" : "shadow-md",
          "group-has-[[data-focus-visible]]/dial:ring-[3px] group-has-[[data-focus-visible]]/dial:ring-ring",
        )}
        style={{ left: (size - knob) / 2, top: (size - knob) / 2, width: knob, height: knob }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-border bg-card"
          style={{
            backgroundImage:
              "radial-gradient(120% 75% at 50% 0%, var(--miyuki-detent-dial-light), transparent 62%), linear-gradient(to top, var(--miyuki-detent-dial-shade), transparent 55%)",
          }}
        />
        <div aria-hidden="true" className="absolute inset-[19%] rounded-full border border-border/70" />
        <motion.div aria-hidden="true" className="absolute inset-0" style={{ rotate: angle }}>
          <span
            className="absolute left-1/2 -translate-x-1/2 rounded-full bg-brand"
            style={{ top: knob * 0.055, height: knob * 0.1, width: Math.max(2, 3 * k) }}
          />
        </motion.div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex items-baseline leading-none tabular-nums" style={{ marginTop: knob * 0.06 }}>
            <span className="font-semibold tracking-[-0.02em] text-foreground" style={{ fontSize: 19 * k }}>
              {figure}
            </span>
            {unit && (
              <span className="ml-0.5 text-muted-foreground" style={{ fontSize: 11 * k }}>
                {unit}
              </span>
            )}
          </span>
        </div>
      </div>
      <SliderTrack className="pointer-events-none absolute top-1/2 left-1/2 size-px overflow-hidden opacity-0">
        <SliderThumb inputRef={inputRef} className="size-px" />
      </SliderTrack>
    </div>
  );
}

interface BezelProps {
  angle: MotionValue<number>;
  cue: MotionValue<number>;
  pitch: number;
  size: number;
  knob: number;
  reduce: boolean;
}

function Bezel({ angle, cue, pitch, size, knob, reduce }: BezelProps) {
  const marks = useRef<(SVGLineElement | null)[]>([]);
  const c = size / 2;
  const k = size / 120;
  const inner = knob / 2 + 2 * k;
  const outer = inner + 3 * k;
  const per = (Math.PI * (inner + outer)) / 360;
  const fine = pitch / Math.max(1, Math.round((pitch * per) / 5.5));
  const reach = Math.max(26 / per, fine * 1.6);

  useEffect(() => {
    let clear = false;
    const draw = () => {
      const a = angle.get();
      const g = cue.get();
      if (g === 0 && clear) return;
      clear = g === 0;
      const base = Math.floor((a - START) / fine);
      const span = reach * (reduce ? 1 : 0.4 + 0.6 * g);
      BEZEL.forEach((j, slot) => {
        const el = marks.current[slot];
        if (!el) return;
        const i = base + j;
        const turn = START + i * fine;
        const u = (turn - a) / span;
        const seen = i >= 0 && turn <= START + SWEEP + 0.01 && Math.abs(u) < 1;
        el.setAttribute("transform", `rotate(${turn.toFixed(2)} ${c} ${c})`);
        el.setAttribute("opacity", seen ? (g * (1 - u * u) ** 2).toFixed(3) : "0");
      });
    };
    draw();
    const offAngle = angle.on("change", draw);
    const offCue = cue.on("change", draw);
    return () => {
      offAngle();
      offCue();
    };
  }, [angle, cue, c, fine, reach, reduce]);

  return (
    <g className="text-brand" stroke="currentColor" strokeWidth={1} strokeLinecap="round">
      {BEZEL.map((j, slot) => (
        <line
          key={j}
          ref={(el) => {
            marks.current[slot] = el;
          }}
          x1={c}
          x2={c}
          y1={c - outer}
          y2={c - inner}
          opacity={0}
        />
      ))}
    </g>
  );
}

"use client";

import { useReducedMotion } from "motion/react";
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from "react";
import { composeRenderProps, SwitchButton, SwitchField, type SwitchFieldProps, Text } from "react-aria-components";
import { cn } from "@/lib/utils";

export type SwitchEffect = "rocker" | "ink" | "blossom" | "bead" | "bolt" | "tide";

export type EffectSwitchSize = "sm" | "md" | "lg";

export interface EffectSwitchProps extends Omit<SwitchFieldProps, "children"> {
  effect?: SwitchEffect;
  size?: EffectSwitchSize;
  children?: ReactNode;
  description?: ReactNode;
  labelPosition?: "start" | "end";
  ref?: Ref<HTMLDivElement>;
}

interface Look {
  on: boolean;
  pressed: boolean;
  hovered: boolean;
  f: number;
  reduce: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

function ease(fn: (t: number) => number, n = 40) {
  const points: string[] = [];
  for (let i = 0; i <= n; i++) points.push(String(r3(fn(i / n))));
  return `linear(${points.join(", ")})`;
}

function spring(stiffness: number, damping: number) {
  const w0 = Math.sqrt(stiffness);
  const z = damping / (2 * w0);
  const wd = w0 * Math.sqrt(1 - z * z);
  const at = (t: number) => 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  const end = Math.log(400 / Math.sqrt(1 - z * z)) / (z * w0);
  return { ms: Math.round(end * 1000), ease: ease((t) => (t >= 1 ? 1 : at(t * end))) };
}

const SETTLE = spring(420, 34);
const FILL = spring(500, 30);

const BOUNCE = {
  ms: 360,
  ease: ease((t) => {
    if (t < 0.5) {
      const s = t / 0.5;
      return s * (0.55 + 0.45 * s);
    }
    if (t < 0.84) return 1 - 0.1 * Math.sin((Math.PI * (t - 0.5)) / 0.34);
    return 1;
  }, 72),
};

const SHOOT = {
  ms: 300,
  ease: ease((t) => {
    if (t < 0.42) {
      const s = t / 0.42;
      return s * (0.3 + 0.7 * s);
    }
    if (t < 0.68) return 1 - 0.06 * Math.sin((Math.PI * (t - 0.42)) / 0.26);
    return 1;
  }, 72),
};

const GROW = "cubic-bezier(0.25, 0.6, 0.3, 1)";

const motionStyle = (reduce: boolean, property: string, curve: { ms: number; ease: string }, delay = 0) =>
  reduce ? "none" : `${property} ${curve.ms}ms ${curve.ease} ${delay}ms`;

const FACTOR: Record<EffectSwitchSize, number> = { sm: 0.8, md: 1, lg: 1.2 };

const TEXT: Record<EffectSwitchSize, { label: string; description: string; gap: string }> = {
  sm: { label: "text-[13px] leading-[18px]", description: "text-xs leading-[18px]", gap: "gap-x-2.5" },
  md: { label: "text-sm leading-5", description: "text-[13px] leading-5", gap: "gap-x-3" },
  lg: { label: "text-[15px] leading-6", description: "text-sm leading-5", gap: "gap-x-3.5" },
};

const RING: Record<SwitchEffect, string> = {
  rocker: "rounded-[9px]",
  ink: "rounded-full",
  blossom: "rounded-full",
  bead: "rounded-md",
  bolt: "rounded-md",
  tide: "rounded-[9px]",
};

function Rocker({ on, pressed, hovered, f, reduce }: Look) {
  const w = Math.round(46 * f);
  const h = Math.round(26 * f);
  const angle = (on ? 12 : -12) * (pressed && !reduce ? 0.45 : 1);
  const fade = reduce ? "opacity 150ms ease" : `opacity ${SETTLE.ms}ms ease`;
  return (
    <span
      className={cn(
        "relative block rounded-[9px] bg-muted ring-1 ring-inset transition-[box-shadow] duration-150",
        "shadow-[inset_0_1px_3px_oklch(0.42_0.09_250/0.18)] dark:shadow-[inset_0_1px_3px_oklch(0_0_0/0.55)]",
        "[--miyuki-switch-collection-shade:oklch(0.42_0.09_250/0.3)] dark:[--miyuki-switch-collection-shade:oklch(0_0_0/0.5)]",
        "[--miyuki-switch-collection-lift:oklch(1_0_0/0)] dark:[--miyuki-switch-collection-lift:oklch(1_0_0/0.08)]",
        hovered ? "ring-muted-foreground/35" : "ring-border-strong",
      )}
      style={{ width: w, height: h, perspective: Math.round(64 * f) }}
    >
      <span
        className="absolute inset-[2px] overflow-hidden rounded-[7px] bg-card shadow-xs ring-1 ring-foreground/[0.06] dark:bg-accent"
        style={{ transform: `rotateY(${angle}deg)`, transition: motionStyle(reduce, "transform", SETTLE) }}
      >
        <span className="absolute inset-y-0 left-0 grid w-1/2 place-items-center">
          <span
            className="rounded-full border-muted-foreground"
            style={{ width: 7.5 * f, height: 7.5 * f, borderWidth: 1.5 * f, borderStyle: "solid" }}
          />
        </span>
        <span className="absolute inset-y-0 right-0 grid w-1/2 place-items-center">
          <span
            className={cn("rounded-full transition-colors duration-200", on ? "bg-brand" : "bg-muted-foreground")}
            style={{ width: 1.75 * f, height: 9 * f }}
          />
        </span>
        <span
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to left, var(--miyuki-switch-collection-lift), transparent 45%, transparent 55%, var(--miyuki-switch-collection-shade))",
            opacity: on ? 0 : 1,
            transition: fade,
          }}
        />
        <span
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to right, var(--miyuki-switch-collection-lift), transparent 45%, transparent 55%, var(--miyuki-switch-collection-shade))",
            opacity: on ? 1 : 0,
            transition: fade,
          }}
        />
      </span>
    </span>
  );
}

function Ink({ on, pressed, hovered, f, reduce }: Look) {
  const w = Math.round(40 * f);
  const h = Math.round(22 * f);
  const inset = 2;
  const thumb = h - inset * 2;
  const travel = w - inset * 2 - thumb;
  const stretch = pressed && !reduce ? Math.round(3 * f) : 0;
  const reach = Math.hypot(w - inset - thumb / 2, h / 2) + 1;
  const rest = Math.max(0, thumb / 2 - 1) / reach;
  return (
    <span
      className={cn(
        "relative block overflow-hidden rounded-full transition-colors duration-200",
        hovered ? "bg-border-strong" : "bg-input",
      )}
      style={{ width: w, height: h }}
    >
      <span
        className="absolute"
        style={{
          left: inset + thumb / 2 - reach,
          top: h / 2 - reach,
          width: reach * 2,
          height: reach * 2,
          transform: `translateX(${on ? travel : 0}px)`,
          transition: motionStyle(reduce, "transform", FILL),
        }}
      >
        <span
          className="block size-full rounded-full bg-brand"
          style={{
            transform: `scale(${on ? 1 : r3(rest)})`,
            transition: reduce
              ? "none"
              : on
                ? `transform 460ms ${GROW} 30ms`
                : "transform 280ms cubic-bezier(0.5, 0, 0.3, 1)",
          }}
        />
      </span>
      <span
        className={cn(
          "absolute rounded-full bg-white shadow-sm",
          "ink:transition-[background-color] ink:duration-200",
          on && "ink:bg-brand-foreground",
        )}
        style={{
          top: inset,
          left: inset,
          height: thumb,
          width: thumb + stretch,
          transform: `translateX(${on ? travel - stretch : 0}px)`,
          transition: reduce ? "none" : `transform ${FILL.ms}ms ${FILL.ease}, width 150ms ease`,
        }}
      />
    </span>
  );
}

const PETAL = "M0 -0.4C-1.9 -1.5 -3.9 -3.2 -3.9 -5.5A3.9 3.9 0 0 1 3.9 -5.5C3.9 -3.2 1.9 -1.5 0 -0.4Z";

function Blossom({ on, hovered, f, reduce }: Look) {
  const s = Math.round(28 * f);
  const well = on ? "stroke-brand-soft" : hovered ? "stroke-accent" : "stroke-muted";
  return (
    <span
      className={cn(
        "relative block rounded-full ring-1 ring-inset ring-border transition-colors duration-200",
        on ? "bg-brand-soft" : hovered ? "bg-accent" : "bg-muted",
      )}
      style={{ width: s, height: s }}
    >
      <svg viewBox="0 0 26 26" className="absolute inset-[3.5%] size-[93%] overflow-visible">
        {[0, 1, 2, 3, 4].map((i) => {
          const delay = (on ? i : 4 - i) * 40;
          const turn = i * 72;
          return (
            <path
              key={i}
              d={PETAL}
              strokeWidth={0.9}
              className={cn(on ? "fill-chart-6" : "fill-muted-foreground", well)}
              style={{
                transformBox: "view-box",
                transformOrigin: "0 0",
                transform: on
                  ? `translate(13px, 13px) rotate(${turn}deg) scale(1)`
                  : `translate(13px, 13px) rotate(${turn + 56}deg) scale(0.66, 0.46)`,
                transition: reduce
                  ? "fill 150ms ease, stroke 150ms ease"
                  : `transform ${FILL.ms}ms ${FILL.ease} ${delay}ms, fill 220ms ease ${delay}ms, stroke 200ms ease`,
              }}
            />
          );
        })}
        <circle
          cx={0}
          cy={0}
          r={2.3}
          className="fill-brand"
          style={{
            transformBox: "view-box",
            transformOrigin: "0 0",
            transform: `translate(13px, 13px) scale(${on ? 1 : 0})`,
            transition: reduce ? "none" : `transform ${FILL.ms}ms ${FILL.ease} ${on ? 150 : 0}ms`,
          }}
        />
      </svg>
    </span>
  );
}

const BEAD = "M-7.5 -2.2L-1.8 -9.6Q0 -11.4 1.8 -9.6L7.5 -2.2L7.5 2.2L1.8 9.6Q0 11.4 -1.8 9.6L-7.5 2.2Z";
const BEAD_LIT = "M-7.5 -2.2L-1.8 -9.6Q-0.9 -10.5 0 -10.6L0 10.6Q-0.9 10.5 -1.8 9.6L-7.5 2.2Z";
const BEAD_SHADE = "M7.5 -2.2L1.8 -9.6Q0.9 -10.5 0 -10.6L0 10.6Q0.9 10.5 1.8 9.6L7.5 2.2Z";
const BEAD_AT = [12, 40];
const WIRE = { from: 4.5, to: 47.5, y: 11, h: 4 };

function Bead({ on, hovered, f, reduce }: Look) {
  const travel = motionStyle(reduce, "transform", BOUNCE);
  const span = BEAD_AT[1] - WIRE.from;
  return (
    <svg viewBox="0 0 52 26" width={52 * f} height={26 * f} className="block overflow-visible">
      <rect
        x={WIRE.from}
        y={WIRE.y}
        width={WIRE.to - WIRE.from}
        height={WIRE.h}
        className={cn("transition-colors duration-200", hovered ? "fill-border-strong" : "fill-input")}
      />
      <rect
        x={WIRE.from}
        y={WIRE.y}
        width={span}
        height={WIRE.h}
        className="fill-brand"
        style={{
          transformBox: "view-box",
          transformOrigin: `${WIRE.from}px 0`,
          transform: `scaleX(${on ? 1 : r3((BEAD_AT[0] - WIRE.from) / span)})`,
          transition: travel,
        }}
      />
      <rect x={1} y={2.5} width={3.5} height={21} rx={1.75} className="fill-muted-foreground" />
      <rect x={47.5} y={2.5} width={3.5} height={21} rx={1.75} className="fill-muted-foreground" />
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0 0",
          transform: `translate(${on ? BEAD_AT[1] : BEAD_AT[0]}px, 13px)`,
          transition: travel,
        }}
      >
        <path d={BEAD} className="fill-foreground" />
        <path d={BEAD_LIT} className="fill-white/25 dark:fill-white/0" />
        <path d={BEAD_SHADE} className="fill-black/0 dark:fill-black/20" />
      </g>
    </svg>
  );
}

const BOLT_TRAVEL = 15;

function Bolt({ on, hovered, f, reduce }: Look) {
  const knob = useRef<SVGGElement>(null);
  const shown = useRef(on);
  useEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    const el = knob.current;
    if (!on || reduce || !el) return;
    const tilt = (deg: number) => `translate(9.5px, 10px) rotate(${deg}deg) translate(-9.5px, -10px)`;
    const anim = el.animate(
      [
        { transform: tilt(0) },
        { transform: tilt(-22), offset: 0.3 },
        { transform: tilt(7), offset: 0.66 },
        { transform: tilt(0) },
      ],
      { duration: 340, delay: Math.round(SHOOT.ms * 0.4), easing: "ease-out" },
    );
    return () => anim.cancel();
  }, [on, reduce]);

  const slide = {
    transformBox: "view-box",
    transformOrigin: "0 0",
    transform: `translateX(${on ? BOLT_TRAVEL : 0}px)`,
    transition: reduce
      ? "none"
      : on
        ? motionStyle(false, "transform", SHOOT)
        : motionStyle(false, "transform", SETTLE, 70),
  } as const;
  const line = hovered ? "stroke-muted-foreground/70" : "stroke-border-strong";
  return (
    <svg viewBox="0 0 60 26" width={60 * f} height={26 * f} className="block overflow-visible">
      <rect
        x={1.75}
        y={5.75}
        width={34.5}
        height={14.5}
        rx={4}
        strokeWidth={1.5}
        className={cn("fill-muted transition-colors duration-200", line)}
      />
      <g style={slide}>
        <rect x={5} y={10} width={27} height={6} rx={3} className="fill-muted-foreground" />
      </g>
      <rect
        x={27.75}
        y={7.75}
        width={6}
        height={10.5}
        rx={2}
        strokeWidth={1.5}
        className={cn("fill-card transition-colors duration-200 dark:fill-accent", line)}
      />
      <g style={slide}>
        <g ref={knob} style={{ transformBox: "view-box", transformOrigin: "0 0" }}>
          <rect x={8} y={4.5} width={3} height={7} rx={1.5} className="fill-foreground" />
          <circle cx={9.5} cy={4.75} r={3.25} className="fill-foreground" />
        </g>
      </g>
      <rect
        x={43.25}
        y={7.25}
        width={14}
        height={11.5}
        rx={3}
        strokeWidth={1.5}
        className={cn("fill-muted transition-colors duration-200", on ? "stroke-brand" : line)}
      />
      <rect
        x={44.75}
        y={8.75}
        width={11}
        height={8.5}
        rx={1.75}
        className="fill-brand"
        style={{
          transformBox: "view-box",
          transformOrigin: "0 17.25px",
          transform: `scaleY(${on ? 1 : 0})`,
          transition: reduce
            ? "opacity 150ms ease"
            : on
              ? `transform 240ms ${GROW} ${Math.round(SHOOT.ms * 0.4)}ms`
              : "transform 120ms ease-in",
          opacity: reduce ? (on ? 1 : 0) : 1,
        }}
      />
    </svg>
  );
}

const TANK = { w: 44, h: 24, floor: 22.5, full: 8.25, r: 5.4, k: (Math.PI * 2) / 26 };
const FLOAT_AT = [9.4, 44 - 9.4];
const EMPTY = TANK.floor + 1.6;
const RESTING = 15.4;

interface Tide {
  level: number;
  levelV: number;
  goal: number;
  x: number;
  xV: number;
  xGoal: number;
  amp: number;
  phase: number;
  dir: number;
}

function createTide(on: boolean): Tide {
  return {
    level: on ? TANK.full : EMPTY,
    levelV: 0,
    goal: on ? TANK.full : EMPTY,
    x: FLOAT_AT[on ? 1 : 0],
    xV: 0,
    xGoal: FLOAT_AT[on ? 1 : 0],
    amp: 0,
    phase: 0,
    dir: 1,
  };
}

const surface = (s: Tide, x: number) => s.level + s.amp * Math.sin(x * TANK.k - s.phase);

function waterPath(s: Tide) {
  let d = `M-1 ${TANK.h + 2}`;
  for (let x = -1; x <= TANK.w + 1; x += 2) d += `L${x} ${r2(surface(s, x))}`;
  return `${d}L${TANK.w + 1} ${TANK.h + 2}Z`;
}

function surfacePath(s: Tide) {
  let d = "";
  for (let x = -1; x <= TANK.w + 1; x += 2) d += `${d ? "L" : "M"}${x} ${r2(surface(s, x))}`;
  return d;
}

const floatY = (s: Tide) => Math.min(RESTING, surface(s, s.x) + 0.9);

function TideTank({ on, hovered, f, reduce }: Look) {
  const clip = useId();
  const [sim] = useState(() => createTide(on));
  const [first] = useState(() => ({ water: waterPath(sim), line: surfacePath(sim), x: sim.x, y: floatY(sim) }));
  const water = useRef<SVGPathElement>(null);
  const line = useRef<SVGPathElement>(null);
  const float = useRef<SVGGElement>(null);

  useEffect(() => {
    const s = sim;
    const goal = on ? TANK.full : EMPTY;
    if (s.goal === goal && s.level === goal) return;
    s.goal = goal;
    s.xGoal = FLOAT_AT[on ? 1 : 0];
    s.dir = on ? 1 : -1;
    const paint = () => {
      water.current?.setAttribute("d", waterPath(s));
      line.current?.setAttribute("d", surfacePath(s));
      float.current?.setAttribute("transform", `translate(${r2(s.x)} ${r2(floatY(s))})`);
    };
    if (reduce) {
      s.level = s.goal;
      s.levelV = 0;
      s.x = s.xGoal;
      s.xV = 0;
      s.amp = 0;
      paint();
      return;
    }
    s.amp = Math.max(s.amp, on ? 1.9 : 1.2);
    let last = -1;
    let raf = requestAnimationFrame(function tick(now) {
      const elapsed = last < 0 ? 1 / 60 : Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const steps = Math.max(1, Math.ceil(elapsed / (1 / 240)));
      const dt = elapsed / steps;
      for (let i = 0; i < steps; i++) {
        s.levelV += (190 * (s.goal - s.level) - 25 * s.levelV) * dt;
        s.level += s.levelV * dt;
        s.xV += (150 * (s.xGoal - s.x) - 20 * s.xV) * dt;
        s.x += s.xV * dt;
        s.amp *= Math.exp(-dt / 0.24);
        s.phase += s.dir * Math.PI * 2 * 1.9 * dt;
      }
      const settled =
        Math.abs(s.goal - s.level) < 0.02 &&
        Math.abs(s.levelV) < 0.05 &&
        Math.abs(s.xGoal - s.x) < 0.02 &&
        Math.abs(s.xV) < 0.05 &&
        s.amp < 0.08;
      if (settled) {
        s.level = s.goal;
        s.levelV = 0;
        s.x = s.xGoal;
        s.xV = 0;
        s.amp = 0;
        paint();
        return;
      }
      paint();
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [on, reduce, sim]);

  const glass = hovered ? "stroke-muted-foreground/55" : "stroke-border-strong";
  return (
    <svg viewBox="0 0 44 24" width={44 * f} height={24 * f} className="block overflow-visible">
      <defs>
        <clipPath id={clip}>
          <rect x={1.5} y={1.5} width={41} height={21} rx={7.25} />
        </clipPath>
      </defs>
      <rect x={0.75} y={0.75} width={42.5} height={22.5} rx={8} className="fill-muted" />
      <g clipPath={`url(#${clip})`}>
        <path ref={water} d={first.water} className="fill-brand" />
        <path
          ref={line}
          d={first.line}
          fill="none"
          strokeWidth={1}
          className="stroke-white/40 dark:stroke-white/25 ink:stroke-black/15"
        />
      </g>
      <rect
        x={0.75}
        y={0.75}
        width={42.5}
        height={22.5}
        rx={8}
        fill="none"
        strokeWidth={1.5}
        className={cn("transition-colors duration-200", glass)}
      />
      <g ref={float} transform={`translate(${r2(first.x)} ${r2(first.y)})`}>
        <circle
          r={TANK.r}
          strokeWidth={0.75}
          className={cn(
            "fill-white stroke-border-strong transition-[fill] duration-200 dark:stroke-black/20",
            on && "ink:fill-brand-foreground ink:stroke-white/10",
          )}
        />
        <path
          d="M-3.2 -2A3.9 3.9 0 0 1 -0.5 -3.75"
          fill="none"
          strokeWidth={1}
          strokeLinecap="round"
          className={cn("stroke-brand/25", on && "ink:stroke-white/20")}
        />
      </g>
    </svg>
  );
}

const INDICATORS: Record<SwitchEffect, (look: Look) => ReactNode> = {
  rocker: Rocker,
  ink: Ink,
  blossom: Blossom,
  bead: Bead,
  bolt: Bolt,
  tide: TideTank,
};

export function EffectSwitch({
  effect = "ink",
  size = "md",
  children,
  description,
  labelPosition = "end",
  className,
  ...props
}: EffectSwitchProps) {
  const reduce = useReducedMotion() === true;
  const f = FACTOR[size];
  const text = TEXT[size];
  const start = labelPosition === "start";
  const hasLabel = children != null;
  const hasDescription = description != null;
  const bare = !hasLabel && !hasDescription;
  const Indicator = INDICATORS[effect];

  return (
    <SwitchField
      {...props}
      className={composeRenderProps(className, (cls) =>
        cn(
          "data-[disabled]:opacity-50",
          bare
            ? "inline-flex"
            : cn(
                "grid items-center gap-y-0.5",
                start ? "w-full grid-cols-[minmax(0,1fr)_auto]" : "w-fit grid-cols-[auto_minmax(0,1fr)]",
                text.gap,
              ),
          cls,
        ),
      )}
    >
      <SwitchButton
        className={cn(
          "group/switch text-foreground outline-none select-none data-[disabled]:cursor-not-allowed",
          bare ? "inline-flex" : "col-span-2 col-start-1 row-start-1 grid grid-cols-subgrid items-center",
          hasDescription && "row-span-2 grid-rows-subgrid",
        )}
      >
        {({ isSelected, isPressed, isHovered, isFocusVisible, isReadOnly }) => {
          const pressed = isPressed && !isReadOnly;
          return (
            <>
              {hasLabel && (
                <span
                  className={cn(
                    "row-start-1",
                    start ? "col-start-1" : "col-start-2",
                    text.label,
                    hasDescription && "font-medium",
                  )}
                >
                  {children}
                </span>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative inline-flex w-fit justify-self-start transition-[scale,box-shadow] duration-150 ease-settle",
                  !bare && (start ? "col-start-2 row-start-1" : "col-start-1 row-start-1"),
                  start && hasDescription && "row-span-2",
                  RING[effect],
                  isFocusVisible && "ring-[3px] ring-ring",
                  pressed && effect !== "rocker" && effect !== "ink" && !reduce && "scale-[0.96]",
                )}
              >
                <Indicator on={isSelected} pressed={pressed} hovered={isHovered} f={f} reduce={reduce} />
              </span>
            </>
          );
        }}
      </SwitchButton>
      {hasDescription && (
        <Text
          slot="description"
          className={cn(
            "pointer-events-none row-start-2 text-muted-foreground",
            start ? "col-start-1" : "col-start-2",
            text.description,
          )}
        >
          {description}
        </Text>
      )}
    </SwitchField>
  );
}

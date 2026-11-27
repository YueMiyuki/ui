"use client";

import { useReducedMotion } from "motion/react";
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from "react";
import { composeRenderProps, ToggleButton, type ToggleButtonProps } from "react-aria-components";
import { MorphPath } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export type ToggleIcon = "bookmark" | "bell" | "pin" | "padlock" | "eye" | "speaker";

export type IconToggleSize = "sm" | "md" | "lg";

export interface IconToggleProps extends Omit<ToggleButtonProps, "children"> {
  icon: ToggleIcon;
  size?: IconToggleSize;
  "aria-label": string;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

interface Drawing {
  on: boolean;
  reduce: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const SETTLE = "cubic-bezier(0.22, 1, 0.36, 1)";
const CURVE_IN = "cubic-bezier(0.55, 0.05, 0.7, 0.9)";

function frames(duration: number, frame: (t: number) => void) {
  let start = -1;
  let raf = requestAnimationFrame(function tick(now) {
    if (start < 0) start = now;
    const t = Math.max(0, (now - start) / 1000);
    frame(Math.min(t, duration));
    if (t < duration) raf = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(raf);
}

const ribbon = (notch: number) =>
  `M7.5 3.5L16.5 3.5C17.33 3.5 18 4.17 18 5L18 20.5L12 ${r2(notch)}L6 20.5L6 5C6 4.17 6.67 3.5 7.5 3.5Z`;
const NOTCH = 16.25;

function Bookmark({ on, reduce }: Drawing) {
  const clip = useId();
  const outline = useRef<SVGPathElement>(null);
  const edge = useRef<SVGPathElement>(null);
  const shown = useRef(on);

  useEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    if (!on || reduce) return;
    const paint = (d: string) => {
      outline.current?.setAttribute("d", d);
      edge.current?.setAttribute("d", d);
    };
    const land = 0.24;
    const stop = frames(land + 0.34, (t) => {
      const s = t - land;
      const dip = s <= 0 || s >= 0.32 ? 0 : 2.6 * Math.exp(-s / 0.085) * Math.sin((Math.PI * 2 * s) / 0.19);
      paint(ribbon(NOTCH + dip));
    });
    return () => {
      stop();
      paint(ribbon(NOTCH));
    };
  }, [on, reduce]);

  return (
    <>
      <defs>
        <clipPath id={clip}>
          <path ref={edge} d={ribbon(NOTCH)} />
        </clipPath>
      </defs>
      <rect
        x={5}
        y={3}
        width={14}
        height={19}
        clipPath={`url(#${clip})`}
        stroke="none"
        className="fill-brand"
        style={{
          transformBox: "view-box",
          transformOrigin: "0 3px",
          transform: reduce ? undefined : `scaleY(${on ? 1 : 0})`,
          opacity: reduce ? (on ? 1 : 0) : 1,
          transition: reduce ? "opacity 150ms ease" : on ? `transform 260ms ${CURVE_IN}` : "transform 180ms ease-out",
        }}
      />
      <path ref={outline} d={ribbon(NOTCH)} />
    </>
  );
}

const BELL =
  "M5.5 16.5C6.6 15.4 7 14 7 12L7 10.5C7 7.74 9.24 5.5 12 5.5C14.76 5.5 17 7.74 17 10.5L17 12C17 14 17.4 15.4 18.5 16.5Z";
const turn = (deg: number) => `translate(12px, 3.6px) rotate(${deg}deg) translate(-12px, -3.6px)`;

function Bell({ on, reduce }: Drawing) {
  const mask = useId();
  const body = useRef<SVGGElement>(null);
  const clapper = useRef<SVGGElement>(null);
  const shown = useRef(on);

  useEffect(() => {
    const parts = [body.current, clapper.current];
    return () => {
      for (const el of parts) for (const anim of el?.getAnimations() ?? []) anim.cancel();
    };
  }, []);

  useEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    if (!on || reduce) return;
    const swing = [0, 15, -11, 7, -3, 0];
    const offsets = [0, 0.18, 0.42, 0.64, 0.84, 1];
    const lag = [0, 4, 20, -15, 9, -3.5, 0];
    const lagAt = [0, 0.1, 0.3, 0.52, 0.72, 0.88, 1];
    const timing = { duration: 640, delay: 110, easing: "ease-in-out" };
    body.current?.animate(
      swing.map((deg, i) => ({ transform: turn(deg), offset: offsets[i] })),
      timing,
    );
    clapper.current?.animate(
      lag.map((deg, i) => ({ transform: turn(deg), offset: lagAt[i] })),
      { ...timing, duration: 700 },
    );
  }, [on, reduce]);

  const strike = {
    strokeDasharray: "1 1.2",
    strokeDashoffset: on ? 1 : 0,
    transition: reduce ? "none" : on ? "stroke-dashoffset 150ms ease-in" : `stroke-dashoffset 260ms ${SETTLE} 60ms`,
  };

  return (
    <>
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
          <rect width={24} height={24} fill="white" />
          <path d="M3.5 3.5L20.5 20.5" pathLength={1} stroke="black" strokeWidth={4.75} style={strike} />
        </mask>
      </defs>
      <g mask={`url(#${mask})`}>
        <g ref={body} style={{ transformBox: "view-box", transformOrigin: "0 0" }}>
          <path d="M12 3.5L12 5.5" />
          <path d={BELL} />
        </g>
        <g ref={clapper} style={{ transformBox: "view-box", transformOrigin: "0 0" }}>
          <path d="M10.1 19.1C10.5 20 11.2 20.5 12 20.5C12.8 20.5 13.5 20 13.9 19.1" />
        </g>
      </g>
      <path d="M3.5 3.5L20.5 20.5" pathLength={1} style={strike} />
    </>
  );
}

const PIN_HEAD =
  "M9.5 3.5L14.5 3.5C15.05 3.5 15.5 3.95 15.5 4.5C15.5 5.05 15.05 5.5 14.5 5.5L14 5.5L14.6 10L16 10C16.55 10 17 10.45 17 11C17 11.55 16.55 12 16 12L8 12C7.45 12 7 11.55 7 11C7 10.45 7.45 10 8 10L9.4 10L10 5.5L9.5 5.5C8.95 5.5 8.5 5.05 8.5 4.5C8.5 3.95 8.95 3.5 9.5 3.5Z";

function Pin({ on, reduce }: Drawing) {
  const fade = useId();
  const tip = { x: 12, y: 20.5 };
  const sink = 3.75;
  const lean = (on: boolean) =>
    `translate(${tip.x}px, ${tip.y}px) rotate(${on ? 0 : 30}deg) translate(${-tip.x}px, ${-tip.y}px)`;
  const move = (property: string, delay = 0) => (reduce ? "none" : `${property} 300ms ${SETTLE} ${delay}ms`);
  return (
    <>
      <defs>
        <linearGradient id={fade} x1={12} y1={0} x2={2.5} y2={0} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="currentColor" stopOpacity={0.42} />
          <stop offset="1" stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d="M12 21L2.5 21"
        pathLength={1}
        stroke={`url(#${fade})`}
        strokeWidth={2.25}
        style={{
          strokeDasharray: on ? "0 2" : "1 2",
          transition: move("stroke-dasharray"),
        }}
      />
      <circle
        cx={12}
        cy={21}
        r={1.1}
        stroke="none"
        fill="currentColor"
        style={{ opacity: on ? 0.35 : 0, transition: reduce ? "opacity 150ms" : "opacity 200ms ease 120ms" }}
      />
      <g
        style={{ transformBox: "view-box", transformOrigin: "0 0", transform: lean(on), transition: move("transform") }}
      >
        <path
          d="M12 20.5L12 12"
          pathLength={8.5}
          style={{
            strokeDasharray: `${on ? 8.5 - sink : 8.5} 20`,
            transition: move("stroke-dasharray", on ? 90 : 0),
          }}
        />
        <g
          style={{
            transformBox: "view-box",
            transformOrigin: "0 0",
            transform: `translateY(${on ? sink : 0}px)`,
            transition: move("transform", on ? 90 : 0),
          }}
        >
          <path
            d={PIN_HEAD}
            fill="currentColor"
            style={{
              fillOpacity: on ? 1 : 0,
              transition: reduce
                ? "fill-opacity 150ms"
                : on
                  ? "fill-opacity 220ms ease 150ms"
                  : "fill-opacity 120ms ease",
            }}
          />
        </g>
      </g>
    </>
  );
}

const LOCK_BODY =
  "M7 11L17 11C18.1 11 19 11.9 19 13L19 18.5C19 19.6 18.1 20.5 17 20.5L7 20.5C5.9 20.5 5 19.6 5 18.5L5 13C5 11.9 5.9 11 7 11Z";
const DROP = (() => {
  const points: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    let v: number;
    if (t < 0.55) {
      const s = t / 0.55;
      v = s * s;
    } else if (t < 0.85) v = 1 - 0.14 * Math.sin((Math.PI * (t - 0.55)) / 0.3);
    else v = 1;
    points.push(String(Math.round(v * 1000) / 1000));
  }
  return `linear(${points.join(", ")})`;
})();

function Padlock({ on, reduce }: Drawing) {
  const lift = on ? 0 : -3;
  const swing = on ? 0 : -26;
  return (
    <>
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0 0",
          transform: `translateY(${lift}px)`,
          transition: reduce ? "none" : on ? `transform 240ms ${DROP} 150ms` : `transform 160ms ${SETTLE}`,
        }}
      >
        <path
          d="M8 11L8 8C8 5.79 9.79 4 12 4C14.21 4 16 5.79 16 8L16 11"
          style={{
            transformBox: "view-box",
            transformOrigin: "0 0",
            transform: `translate(8px, 11px) rotate(${swing}deg) translate(-8px, -11px)`,
            transition: reduce ? "none" : on ? `transform 200ms ${SETTLE}` : `transform 260ms ${SETTLE} 110ms`,
          }}
        />
      </g>
      <path d={LOCK_BODY} className="fill-[var(--miyuki-icon-toggles-face)]" />
      <circle cx={12} cy={15.25} r={1.4} strokeWidth={1.5} />
      <path d="M12 16.65L12 17.9" strokeWidth={1.5} />
      <circle
        cx={12}
        cy={15.25}
        r={1.45}
        stroke="none"
        fill="currentColor"
        style={{
          transformBox: "view-box",
          transformOrigin: "12px 15.25px",
          transform: reduce ? undefined : `scale(${on ? 1 : 0})`,
          opacity: reduce ? (on ? 1 : 0) : 1,
          transition: reduce ? "opacity 150ms" : on ? `transform 220ms ${SETTLE} 300ms` : "transform 120ms ease-in",
        }}
      />
    </>
  );
}

const lid = (y0: number, cy: number) => `M2.75 ${y0}C6 ${cy} 18 ${cy} 21.25 ${y0}`;
const lidAt = (y0: number, cy: number, t: number): [number, number] => {
  const u = 1 - t;
  return [
    u * u * u * 2.75 + 3 * u * u * t * 6 + 3 * u * t * t * 18 + t * t * t * 21.25,
    (u * u * u + t * t * t) * y0 + 3 * u * t * cy,
  ];
};
const SHUT = { y0: 10.5, cy: 15.5 };
const LASH_AT = [0.27, 0.5, 0.73];
const lashes = (y0: number, cy: number, length: number) =>
  LASH_AT.map((t) => {
    const [x, y] = lidAt(y0, cy, t);
    const lean = (t - 0.5) * 2.2;
    return `M${r2(x)} ${r2(y)}L${r2(x + lean * length * 0.45)} ${r2(y + length)}`;
  }).join("");
const ring = (r: number, cx: number, cy: number) =>
  `M${cx} ${r2(cy - r)}C${r2(cx + r * 0.55)} ${r2(cy - r)} ${r2(cx + r)} ${r2(cy - r * 0.55)} ${r2(cx + r)} ${cy}C${r2(cx + r)} ${r2(cy + r * 0.55)} ${r2(cx + r * 0.55)} ${r2(cy + r)} ${cx} ${r2(cy + r)}C${r2(cx - r * 0.55)} ${r2(cy + r)} ${r2(cx - r)} ${r2(cy + r * 0.55)} ${r2(cx - r)} ${cy}C${r2(cx - r)} ${r2(cy - r * 0.55)} ${r2(cx - r * 0.55)} ${r2(cy - r)} ${cx} ${r2(cy - r)}Z`;
const [, SHUT_MID] = lidAt(SHUT.y0, SHUT.cy, 0.5);
const EYE = {
  open: [lid(12, 6.5), lid(12, 17.5), ring(3, 12, 12), lashes(12, 17.5, 0)],
  shut: [lid(SHUT.y0, SHUT.cy), lid(SHUT.y0, SHUT.cy), ring(0, 12, r2(SHUT_MID)), lashes(SHUT.y0, SHUT.cy, 2.6)],
};
const BLINK = { stiffness: 380, damping: 30 };

function Eye({ on }: Drawing) {
  const shape = on ? EYE.open : EYE.shut;
  return (
    <>
      {shape.map((d, i) => (
        <MorphPath key={i} d={d} transition={BLINK} />
      ))}
    </>
  );
}

const CONE =
  "M4 9.25L7 9.25L11.5 5.25L11.5 18.75L7 14.75L4 14.75C3.45 14.75 3 14.3 3 13.75L3 10.25C3 9.7 3.45 9.25 4 9.25Z";
const WAVES = {
  on: ["M15 9.5C16.4 10.9 16.4 13.1 15 14.5", "M17.5 6.75C20.6 9.6 20.6 14.4 17.5 17.25"],
  off: ["M15.5 9.5C17.17 11.17 18.83 12.83 20.5 14.5", "M20.5 9.5C18.83 11.17 17.17 12.83 15.5 14.5"],
};

function Speaker({ on, reduce }: Drawing) {
  const [late, setLate] = useState(on);
  useEffect(() => {
    if (late === on) return;
    const id = setTimeout(() => setLate(on), reduce ? 0 : 90);
    return () => clearTimeout(id);
  }, [on, late, reduce]);
  const first = on ? on : late;
  const second = on ? late : on;
  return (
    <>
      <path d={CONE} />
      <MorphPath d={first ? WAVES.on[0] : WAVES.off[0]} />
      <MorphPath d={second ? WAVES.on[1] : WAVES.off[1]} />
    </>
  );
}

const DRAWINGS: Record<ToggleIcon, (drawing: Drawing) => ReactNode> = {
  bookmark: Bookmark,
  bell: Bell,
  pin: Pin,
  padlock: Padlock,
  eye: Eye,
  speaker: Speaker,
};

const sizes: Record<IconToggleSize, { box: string; padded: string; icon: number }> = {
  sm: { box: "h-8 min-w-8", padded: "gap-1.5 ps-2 pe-3 text-[13px]", icon: 16 },
  md: { box: "h-9 min-w-9", padded: "gap-2 ps-2.5 pe-3.5 text-sm", icon: 18 },
  lg: { box: "h-11 min-w-11", padded: "gap-2 ps-3 pe-4 text-sm", icon: 22 },
};

export function IconToggle({ icon, size = "md", children, className, ...props }: IconToggleProps) {
  const reduce = useReducedMotion() === true;
  const s = sizes[size];
  const Drawing = DRAWINGS[icon];
  return (
    <ToggleButton
      {...props}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/toggle relative inline-flex shrink-0 cursor-default items-center justify-center rounded-lg border font-medium whitespace-nowrap outline-none select-none",
          "border-border-strong bg-card text-foreground shadow-xs",
          "[--miyuki-icon-toggles-face:var(--card)]",
          "transition-[scale,background-color,border-color,color,box-shadow] duration-150 ease-settle",
          "data-[hovered]:bg-accent data-[hovered]:[--miyuki-icon-toggles-face:var(--accent)]",
          "data-[selected]:border-brand/30 data-[selected]:bg-brand-soft data-[selected]:text-brand-strong data-[selected]:[--miyuki-icon-toggles-face:var(--brand-soft)]",
          "data-[selected]:data-[hovered]:border-brand/45",
          "data-[pressed]:scale-[0.96]",
          "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          s.box,
          children != null && s.padded,
          cls,
        ),
      )}
    >
      {({ isSelected }) => (
        <>
          <svg
            viewBox="0 0 24 24"
            width={s.icon}
            height={s.icon}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="shrink-0 overflow-visible"
          >
            <Drawing on={isSelected} reduce={reduce} />
          </svg>
          {children != null && <span>{children}</span>}
        </>
      )}
    </ToggleButton>
  );
}

"use client";

import {
  type CSSProperties,
  type HTMLAttributes,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, Toolbar } from "react-aria-components";
import { cn } from "@/lib/utils";

export type RadarBlipTone = "brand" | "success" | "warning" | "destructive";

export interface RadarBlip {
  id: string;
  angle: number;
  distance: number;
  label: string;
  tone?: RadarBlipTone;
}

export interface RadarSweepProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onChange"> {
  blips: RadarBlip[];
  period?: number;
  rings?: number;
  paused?: boolean;
  size?: number;
  onBlipSelect?: (blip: RadarBlip) => void;
  activeBlip?: string | null;
  onActiveBlipChange?: (id: string | null) => void;
  ref?: Ref<HTMLDivElement>;
}

const keyframes = `
@keyframes miyuki-radar-sweep-turn { to { transform: rotate(360deg); } }
@keyframes miyuki-radar-sweep-blip {
  0% { opacity: 1; transform: scale(1.4); }
  5% { opacity: 1; transform: scale(1); }
  30% { opacity: 0.6; transform: scale(0.95); }
  60% { opacity: 0.36; transform: scale(0.9); }
  100% { opacity: 0.2; transform: scale(0.85); }
}
@keyframes miyuki-radar-sweep-ping {
  0% { opacity: 0.75; transform: scale(0.8); }
  18%, 100% { opacity: 0; transform: scale(3); }
}
`;

const tones: Record<RadarBlipTone, { dot: string; ring: string; glow: string }> = {
  brand: { dot: "bg-brand", ring: "border-brand", glow: "var(--brand)" },
  success: { dot: "bg-success", ring: "border-success", glow: "var(--success)" },
  warning: { dot: "bg-warning", ring: "border-warning", glow: "var(--warning)" },
  destructive: { dot: "bg-destructive", ring: "border-destructive", glow: "var(--destructive)" },
};

const n = (v: number) => Number(v.toFixed(3));
const RAD = Math.PI / 180;
const REACH = 0.84;
const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

const BEAM = [
  "conic-gradient(from 0deg,",
  "transparent 0deg 286deg,",
  "color-mix(in oklab, var(--miyuki-radar-sweep-wash) 14%, transparent) 312deg,",
  "color-mix(in oklab, var(--miyuki-radar-sweep-wash) 42%, transparent) 338deg,",
  "color-mix(in oklab, var(--miyuki-radar-sweep-wash) 78%, transparent) 354deg,",
  "var(--miyuki-radar-sweep-wash) 360deg)",
].join(" ");

const wrap = (deg: number) => ((deg % 360) + 360) % 360;

const EDGE = 4;
const LIFT = 16;
const HALF = 14;

interface Place {
  left: number;
  top: number;
  below: boolean;
  origin: string;
  max: number;
}

const spot = (blip: RadarBlip) => {
  const reach = Math.min(1, Math.max(0, blip.distance)) * REACH * 50;
  return {
    x: 50 + reach * Math.sin(blip.angle * RAD),
    y: 50 - reach * Math.cos(blip.angle * RAD),
  };
};

export function RadarSweep({
  blips,
  period = 4,
  rings = 3,
  paused = false,
  size = 320,
  onBlipSelect,
  activeBlip,
  onActiveBlipChange,
  className,
  style,
  ref,
  "aria-label": ariaLabel = "Radar",
  ...props
}: RadarSweepProps) {
  const root = useRef<HTMLDivElement | null>(null);
  const beam = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const active = activeBlip !== undefined ? activeBlip : own;

  const sorted = useMemo(() => [...blips].sort((a, b) => wrap(a.angle) - wrap(b.angle)), [blips]);

  const setActive = (id: string | null) => {
    setOwn(id);
    onActiveBlipChange?.(id);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    const lead = beam.current?.getAnimations()[0];
    if (!el || !lead) return;
    const run = !paused && visible;
    const pulses = sorted.flatMap((blip) =>
      Array.from(el.querySelectorAll(`[data-blip="${CSS.escape(blip.id)}"] [data-pulse]`)).flatMap((node) =>
        node.getAnimations(),
      ),
    );
    for (const a of pulses) {
      if (lead.startTime != null && run) a.startTime = lead.startTime;
      else a.currentTime = lead.currentTime;
    }
    for (const a of [lead, ...pulses]) {
      if (run && a.playState !== "running") a.play();
      if (!run && a.playState === "running") a.pause();
    }
  }, [sorted, paused, visible]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      const next: Record<string, Place> = {};
      for (const blip of sorted) {
        const tip = el.querySelector<HTMLElement>(`[data-blip="${CSS.escape(blip.id)}"] [data-tip]`);
        if (!tip) continue;
        const max = Math.max(0, width - EDGE * 2);
        const w = Math.min(tip.offsetWidth, max);
        const h = tip.offsetHeight;
        const { x, y } = spot(blip);
        const bx = (x / 100) * width;
        const by = (y / 100) * height;
        const left = Math.min(Math.max(bx - w / 2, EDGE), Math.max(EDGE, width - EDGE - w));
        const above = by - LIFT - h;
        const under = by + LIFT;
        const below = above < EDGE && (under + h <= height - EDGE || EDGE - above > under + h - (height - EDGE));
        const top = below ? under : above;
        next[blip.id] = {
          left: Math.round(left - (bx - HALF)),
          top: Math.round(top - (by - HALF)),
          below,
          origin: `${Math.round(bx - left)}px ${below ? 0 : h}px`,
          max,
        };
      }
      setPlaces(next);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    for (const tip of el.querySelectorAll("[data-tip]")) ro.observe(tip);
    return () => ro.disconnect();
  }, [sorted]);

  const setRef = (el: HTMLDivElement | null) => {
    root.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <div
      ref={setRef}
      {...props}
      className={cn(
        "relative isolate aspect-square shrink-0 select-none",
        "[--miyuki-radar-sweep-wash:color-mix(in_oklab,var(--brand)_30%,transparent)]",
        "dark:[--miyuki-radar-sweep-wash:color-mix(in_oklab,var(--brand)_52%,transparent)]",
        className,
      )}
      style={{ width: size, maxWidth: "100%", ...style }}
    >
      <style href="miyuki-radar-sweep" precedence="miyuki">
        {keyframes}
      </style>
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden rounded-full border border-border bg-card shadow-sm dark:bg-[color-mix(in_oklab,var(--card)_70%,var(--background))]"
      >
        <div
          ref={beam}
          className="absolute inset-0 rounded-full will-change-transform motion-safe:animate-[miyuki-radar-sweep-turn_var(--miyuki-radar-sweep-period)_linear_infinite] motion-reduce:rotate-[118deg]"
          style={{ background: BEAM, "--miyuki-radar-sweep-period": `${period}s` } as CSSProperties}
        >
          <div className="absolute bottom-1/2 left-1/2 h-1/2 w-[1.5px] -translate-x-1/2 bg-linear-to-t from-brand/10 to-brand/70 dark:to-brand" />
          <div className="absolute bottom-1/2 left-1/2 hidden h-1/2 w-2 -translate-x-1/2 bg-linear-to-t from-transparent to-brand/25 dark:block" />
        </div>
        <svg viewBox="0 0 200 200" fill="none" className="absolute inset-0 size-full text-foreground">
          {Array.from({ length: rings }, (_, i) => (
            <circle
              key={i}
              cx={100}
              cy={100}
              r={n((REACH * 100 * (i + 1)) / rings)}
              stroke="currentColor"
              strokeOpacity={i === rings - 1 ? 0.16 : 0.1}
              strokeWidth={0.75}
            />
          ))}
          <path d="M100 8V192M8 100H192" stroke="currentColor" strokeOpacity={0.08} strokeWidth={0.75} />
          {TICKS.map((deg) => {
            const major = deg % 30 === 0;
            const r1 = 97;
            const r0 = major ? 91.5 : 94;
            const s = Math.sin(deg * RAD);
            const c = -Math.cos(deg * RAD);
            return (
              <path
                key={deg}
                d={`M${n(100 + r0 * s)} ${n(100 + r0 * c)}L${n(100 + r1 * s)} ${n(100 + r1 * c)}`}
                stroke="currentColor"
                strokeOpacity={major ? 0.32 : 0.16}
                strokeWidth={major ? 1 : 0.75}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      </div>
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-foreground/60 ring-4 ring-foreground/8"
      />
      <Toolbar aria-label={ariaLabel} className="absolute inset-0">
        {sorted.map((blip) => {
          const tone = tones[blip.tone ?? "brand"];
          const { x, y } = spot(blip);
          const lit = active === blip.id;
          const place = places[blip.id];
          const below = place ? place.below : y < 24;
          const delay = `${n((wrap(blip.angle) / 360) * period - period)}s`;
          const pulse = {
            animationDelay: delay,
            "--miyuki-radar-sweep-period": `${period}s`,
          } as CSSProperties;
          return (
            <Button
              key={blip.id}
              aria-label={blip.label}
              onPress={() => onBlipSelect?.(blip)}
              onHoverChange={(hovered) => {
                if (hovered) setActive(blip.id);
                else if (active === blip.id) setActive(null);
              }}
              onFocusChange={(focused) => {
                if (focused) setActive(blip.id);
                else if (active === blip.id) setActive(null);
              }}
              data-blip={blip.id}
              data-lit={lit || undefined}
              className={cn(
                "group/blip absolute grid size-7 -translate-1/2 cursor-default place-items-center rounded-full outline-none",
                "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
                lit && "z-10",
              )}
              style={{ left: `${n(x)}%`, top: `${n(y)}%` }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute size-2 rounded-full border-[1.5px] opacity-0",
                  tone.ring,
                  "motion-safe:animate-[miyuki-radar-sweep-ping_var(--miyuki-radar-sweep-period)_linear_infinite]",
                )}
                data-pulse
                style={pulse}
              />
              <span
                aria-hidden="true"
                className="absolute grid size-6 place-items-center motion-safe:animate-[miyuki-radar-sweep-blip_var(--miyuki-radar-sweep-period)_linear_infinite]"
                data-pulse
                style={pulse}
              >
                <span
                  className="absolute inset-0 rounded-full opacity-0 dark:opacity-60"
                  style={{ background: `radial-gradient(circle, ${tone.glow} 0%, transparent 62%)` }}
                />
                <span className={cn("relative size-2 rounded-full", tone.dot)} />
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute size-2 rounded-full transition-[opacity,scale] duration-150 ease-settle",
                  tone.dot,
                  lit ? "scale-125 opacity-100" : "scale-100 opacity-0",
                )}
                style={{ boxShadow: `0 0 0 3px color-mix(in oklab, ${tone.glow} 24%, transparent)` }}
              />
              <span
                aria-hidden="true"
                data-tip
                className={cn(
                  "pointer-events-none absolute w-max max-w-48 rounded-md bg-primary px-2 py-1 text-xs leading-4 font-medium text-primary-foreground shadow-md",
                  !place &&
                    cn(
                      "left-1/2 -translate-x-1/2",
                      below ? "top-full mt-0.5 origin-top" : "bottom-full mb-0.5 origin-bottom",
                    ),
                  lit
                    ? "translate-y-0 scale-100 opacity-100 transition-[opacity,translate,scale] duration-200 ease-settle"
                    : cn(
                        "scale-[0.96] opacity-0 transition-[opacity,translate,scale] duration-[120ms] ease-in",
                        below ? "-translate-y-1" : "translate-y-1",
                      ),
                  "motion-reduce:translate-y-0 motion-reduce:scale-100",
                )}
                style={
                  place
                    ? {
                        left: place.left,
                        top: place.top,
                        maxWidth: Math.min(192, place.max),
                        transformOrigin: place.origin,
                      }
                    : undefined
                }
              >
                {blip.label}
              </span>
            </Button>
          );
        })}
      </Toolbar>
    </div>
  );
}

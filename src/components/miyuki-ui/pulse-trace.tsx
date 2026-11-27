"use client";

import { useReducedMotion } from "motion/react";
import { type HTMLAttributes, type Ref, useEffect, useId, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";

export interface PulseTraceProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  bpm?: number;
  paused?: boolean;
  width?: number;
  height?: number;
  label?: string;
  color?: string;
  ref?: Ref<HTMLDivElement>;
}

const SPEED = 90;
const LAYERS = 5;
const LAYER_IDS = Array.from({ length: LAYERS }, (_, m) => m);
const GLOW = 2;
const HEART =
  "M10 17.2C9.4 16.8 2.6 12.4 2.6 7.4C2.6 5 4.4 3.1 6.7 3.1C8.1 3.1 9.3 3.9 10 5C10.7 3.9 11.9 3.1 13.3 3.1C15.6 3.1 17.4 5 17.4 7.4C17.4 12.4 10.6 16.8 10 17.2Z";

const BEAT: [number, number][] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 6; i++) {
    const u = 0.1 + (i / 6) * 0.13;
    out.push([u, 0.12 * Math.sin((Math.PI * (u - 0.1)) / 0.13)]);
  }
  out.push([0.3, 0], [0.325, -0.07], [0.355, 1], [0.39, -0.24], [0.42, 0], [0.5, 0]);
  for (let i = 1; i <= 9; i++) {
    const s = i / 9;
    const u = 0.5 + s * 0.22;
    out.push([u, 0.22 * Math.sin(Math.PI * s ** 0.85)]);
  }
  return out;
})();

const R_AT = 0.355;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

const beatsFor = (width: number, bpm: number) =>
  clamp(Math.round((width * bpm) / (60 * SPEED)), 2, Math.ceil((width * 240) / (60 * SPEED)));

interface Trace {
  d: string;
  xs: number[];
  ys: number[];
  arc: number[];
}

function trace(width: number, height: number, beat: number): Trace {
  const base = height * 0.64;
  const amp = height * 0.5;
  const xs: number[] = [];
  const ys: number[] = [];
  const first = -1;
  const last = Math.ceil((2 * width) / beat) + 2;
  for (let k = first; k < last; k++) {
    for (const [u, a] of BEAT) {
      xs.push((k + u) * beat);
      ys.push(base - a * amp);
    }
  }
  xs.push(last * beat);
  ys.push(base);
  const arc = [0];
  let d = `M${r2(xs[0])} ${r2(ys[0])}`;
  for (let i = 1; i < xs.length; i++) {
    arc.push(arc[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
    d += `L${r2(xs[i])} ${r2(ys[i])}`;
  }
  return { d, xs, ys, arc };
}

function locate(t: Trace, x: number) {
  const { xs, ys, arc } = t;
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  const span = xs[hi] - xs[lo] || 1;
  const f = clamp((x - xs[lo]) / span, 0, 1);
  return {
    s: arc[lo] + f * (arc[hi] - arc[lo]),
    y: ys[lo] + f * (ys[hi] - ys[lo]),
  };
}

const tailFor = (beat: number) => clamp(beat * 0.6, 36, 72);

function head(t: Trace, x: number, beat: number, width: number) {
  const at = locate(t, x);
  const lap = locate(t, x + width).s - at.s;
  const tail = tailFor(beat);
  const dashes = Array.from({ length: LAYERS }, (_, m) => {
    const from = locate(t, x - (tail * (m + 1)) / LAYERS).s;
    const len = Math.max(0.01, at.s - from);
    return { array: `${r2(len)} ${r2(Math.max(0.01, lap - len))}`, offset: r2(len - at.s) };
  });
  return { y: at.y, dashes };
}

const easeSettle = (t: number) => 1 - (1 - t) ** 4;

const now = () => performance.now();

export function PulseTrace({
  bpm = 72,
  paused = false,
  width = 240,
  height = 64,
  label = "Heart rate",
  color = "var(--brand)",
  className,
  style,
  ref,
  ...props
}: PulseTraceProps) {
  const reduce = useReducedMotion() === true;
  const beats = beatsFor(width, bpm);
  const beat = width / beats;
  const first = useMemo(() => {
    const t = trace(width, height, beat);
    return { t, h: head(t, width * 0.62, beat, width) };
  }, [width, height, beat]);

  const svg = useRef<SVGSVGElement>(null);
  const fade = `miyuki-pulse-trace-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const heart = useRef<SVGSVGElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const state = useRef({
    x: width * 0.62,
    beat,
    from: beat,
    to: beat,
    morphAt: -1,
    shown: bpm,
    fromBpm: bpm,
    lastR: -1e9,
  });
  const running = !paused && !reduce;

  useEffect(() => {
    const s = state.current;
    s.from = s.beat;
    s.to = beat;
    s.fromBpm = s.shown;
    s.morphAt = reduce ? -1 : now();
    if (reduce) {
      s.beat = beat;
      s.shown = bpm;
    }
  }, [beat, bpm, reduce]);

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const s = state.current;
    const base = root.querySelector<SVGPathElement>("[data-trace]");
    const glow = root.querySelector<SVGPathElement>("[data-glow]");
    const layers = Array.from(root.querySelectorAll<SVGPathElement>("[data-layer]"));
    const dots = Array.from(root.querySelectorAll<SVGGElement>("[data-head]"));
    let raf = 0;
    let last = -1;
    let seen = true;
    let built = s.beat;
    let t = trace(width, height, s.beat);

    const paint = () => {
      if (Math.abs(built - s.beat) > 1e-4) {
        t = trace(width, height, s.beat);
        built = s.beat;
        base?.setAttribute("d", t.d);
        glow?.setAttribute("d", t.d);
        for (const l of layers) l.setAttribute("d", t.d);
      }
      const h = head(t, s.x, s.beat, width);
      layers.forEach((l, m) => {
        l.style.strokeDasharray = h.dashes[m].array;
        l.style.strokeDashoffset = String(h.dashes[m].offset);
      });
      if (glow) {
        glow.style.strokeDasharray = h.dashes[GLOW].array;
        glow.style.strokeDashoffset = String(h.dashes[GLOW].offset);
      }
      for (const dot of dots) dot.setAttribute("transform", `translate(${r2(s.x)} ${r2(h.y)})`);
    };

    const tick = (time: number) => {
      const dt = last < 0 ? 0 : clamp((time - last) / 1000, 0, 0.1);
      last = time;
      if (s.morphAt >= 0) {
        const p = clamp((time - s.morphAt) / 520, 0, 1);
        const e = easeSettle(p);
        s.beat = s.from + (s.to - s.from) * e;
        s.shown = Math.round(s.fromBpm + (bpm - s.fromBpm) * e);
        const text = figure.current?.firstChild;
        if (text) text.nodeValue = String(s.shown);
        if (p >= 1) s.morphAt = -1;
      }
      const speed = (s.beat * bpm) / 60;
      const before = s.x;
      s.x += speed * dt;
      const phaseBefore = before / s.beat - R_AT;
      const phaseAfter = s.x / s.beat - R_AT;
      if (Math.floor(phaseAfter) > Math.floor(phaseBefore)) s.lastR = time;
      if (s.x >= width) s.x -= width;
      const since = (time - s.lastR) / 1000;
      const swell = since < 0.07 ? since / 0.07 : Math.max(0, 1 - (since - 0.07) / 0.32);
      if (heart.current) heart.current.style.transform = `scale(${r2(1 + 0.22 * swell * swell)})`;
      paint();
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || !running || !seen || document.hidden) return;
      last = -1;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    if (!running) {
      s.beat = beat;
      s.shown = bpm;
      const text = figure.current?.firstChild;
      if (text) text.nodeValue = String(bpm);
      if (heart.current) heart.current.style.transform = "";
      paint();
      return;
    }

    const io = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) start();
      else stop();
    });
    io.observe(root);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [running, width, height, bpm, beat]);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`${label}: ${bpm} beats per minute`}
      {...props}
      className={cn("inline-flex max-w-full flex-wrap items-center gap-x-5 gap-y-3", className)}
      style={style}
    >
      <svg
        ref={svg}
        aria-hidden="true"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block h-auto max-w-full shrink overflow-hidden"
        style={{ color }}
      >
        <path
          data-trace
          d={first.t.d}
          stroke="currentColor"
          strokeWidth={1.5}
          className={reduce ? "opacity-100" : "opacity-25 dark:opacity-30"}
        />
        {reduce ? null : (
          <g mask={`url(#${fade}-mask)`}>
            <defs>
              <linearGradient id={`${fade}-edge`} gradientUnits="userSpaceOnUse" x1={0} x2={width} y1={0} y2={0}>
                <stop offset={0} stopColor="#fff" stopOpacity={0} />
                <stop offset={r2(8 / width)} stopColor="#fff" />
                <stop offset={r2(1 - 20 / width)} stopColor="#fff" />
                <stop offset={1} stopColor="#fff" stopOpacity={0} />
              </linearGradient>
              <mask id={`${fade}-mask`} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
                <rect width={width} height={height} fill={`url(#${fade}-edge)`} />
              </mask>
            </defs>
            <path
              data-glow
              d={first.t.d}
              stroke="currentColor"
              strokeWidth={6}
              className="opacity-0 dark:opacity-20"
              style={{
                strokeDasharray: first.h.dashes[GLOW].array,
                strokeDashoffset: first.h.dashes[GLOW].offset,
              }}
            />
            {LAYER_IDS.map((m) => (
              <path
                key={m}
                data-layer
                d={first.t.d}
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="butt"
                strokeOpacity={1 / (m + 1)}
                style={{ strokeDasharray: first.h.dashes[m].array, strokeDashoffset: first.h.dashes[m].offset }}
              />
            ))}
            <g data-head transform={`translate(${r2(width * 0.62)} ${r2(first.h.y)})`}>
              <circle r={6} fill="currentColor" className="opacity-0 dark:opacity-25" />
              <circle r={2.4} fill="currentColor" />
            </g>
          </g>
        )}
      </svg>
      <span className="flex items-center gap-2.5">
        <svg
          ref={heart}
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-5 shrink-0 fill-destructive will-change-transform"
        >
          <path d={HEART} />
        </svg>
        <span className="flex items-baseline gap-1">
          <span ref={figure} className="text-3xl leading-none font-semibold tracking-tight tabular-nums">
            {bpm}
          </span>
          <span className="text-sm text-muted-foreground">bpm</span>
        </span>
      </span>
    </div>
  );
}

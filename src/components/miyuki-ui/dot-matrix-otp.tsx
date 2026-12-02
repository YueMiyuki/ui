"use client";

import { CircleAlert } from "lucide-react";
import { animate, useReducedMotion } from "motion/react";
import {
  type ChangeEvent,
  type ComponentProps,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { onThemeChange, type Rgba, toRgba } from "@/components/miyuki-ui/lib/color";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { cn } from "@/lib/utils";

export type DotMatrixOTPStatus = "idle" | "success" | "error";

export interface DotMatrixOTPProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  groups?: number[];
  status?: DotMatrixOTPStatus;
  successLabel?: ReactNode;
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  isDisabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
  color?: string;
  successColor?: string;
}

const PITCH = 5;
const RADIUS = 1.5;
const CELL_W = 39;
const CELL_H = 51;
const GAP = 6;
const SEP_W = 16;
const BLEED = 24;
const GRID_X = (CELL_W - 4 * PITCH) / 2;
const GRID_Y = (CELL_H - 6 * PITCH) / 2;
const CHECK_H = Math.round(CELL_H * 1.3);
const SMALL_H = 20;
const LABEL_GAP = 10;

const TYPE_GAP = 14;
const TYPE_BUDGET = 320;
const DOT_IN = 160;
const PASTE_GAP = 40;
const OUT_TOTAL = 120;
const OUT_DOT = 50;
const FLY_GAP = 70;
const FLY_JITTER = 40;
const FLY = 520;
const LIFT = 24;
const POP = 220;
const HL_DELAY = 120;
const HL = 600;
const HL_WIDTH = 0.1;
const SHRINK_DELAY = 300;
const SHRINK = 380;
const LABEL_IN = 300;
const LABEL_LAG = 60;
const LABEL_OUT = 160;
const GROW = 280;
const BACK = 420;
const BACK_GAP = 45;
const BACK_JITTER = 30;
const GLITCH = 280;
const FADE = 200;
const QUICK = 150;
const BLINK = 1100;
const BLINK_ON = 0.55;

const X = 0;
const Y = 1;
const S = 2;
const A = 3;
const LIT = 4;
const OK = 5;
const BAD = 6;
const GLOW = 7;
const HALO = 8;

const STROKES: Record<string, string> = {
  "0": "30 10 01 05 16 36 45 41",
  "1": "11 20 26|16 36",
  "2": "01 10 30 41 42 06 46",
  "3": "01 10 30 41 42 33 23|33 44 45 36 16 05",
  "4": "00 04 44|30 36",
  "5": "40 00 02 32 43 45 36 16 05",
  "6": "30 20 02 05 16 36 45 44 33 13",
  "7": "00 40 41 14 16",
  "8": "30 10 01 02 13 33 44 45 36 16 05 04 13 33 42 41",
  "9": "42 41 30 10 01 02 13 43 44 35 26 16",
};

const glyphs = new Map<string, [number, number][]>();

function glyph(ch: string) {
  const hit = glyphs.get(ch);
  if (hit) return hit;
  const points: [number, number][] = [];
  const seen = new Set<number>();
  const add = (x: number, y: number) => {
    if (seen.has(y * 5 + x)) return;
    seen.add(y * 5 + x);
    points.push([x, y]);
  };
  for (const stroke of (STROKES[ch] ?? "").split("|")) {
    const nodes = stroke
      .split(" ")
      .filter(Boolean)
      .map((n) => [Number(n[0]), Number(n[1])]);
    if (nodes.length === 0) continue;
    add(nodes[0][0], nodes[0][1]);
    for (let i = 1; i < nodes.length; i++) {
      const [x0, y0] = nodes[i - 1];
      const [x1, y1] = nodes[i];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let s = 1; s <= steps; s++) {
        add(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps));
      }
    }
  }
  glyphs.set(ch, points);
  return points;
}

interface Target {
  x: number;
  y: number;
  t: number;
}

function checkTargets(n: number): Target[] {
  if (n === 0) return [];
  const h = CHECK_H;
  const a0 = [-0.7 * h, 0.02 * h];
  const v0 = [-0.22 * h, 0.5 * h];
  const t0 = [0.7 * h, -0.5 * h];
  const normal = (p: number[], q: number[]) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
  };
  const n1 = normal(a0, v0);
  const n2 = normal(v0, t0);
  const den = 1 + n1[0] * n2[0] + n1[1] * n2[1];
  const miter = [(n1[0] + n2[0]) / den, (n1[1] + n2[1]) / den];
  const total = Math.hypot(v0[0] - a0[0], v0[1] - a0[1]) + Math.hypot(t0[0] - v0[0], t0[1] - v0[1]);
  const rows = total / Math.ceil(n / 2) < 0.8 * PITCH ? 3 : 2;
  const step = total / Math.ceil(n / rows);
  const gap = Math.min(4, Math.max(3, Math.sqrt(Math.max(0, (0.85 * PITCH) ** 2 - (step / 2) ** 2))));
  const lines = Array.from({ length: rows }, (_, k) => {
    const o = (k - (rows - 1) / 2) * gap;
    const a = [a0[0] + n1[0] * o, a0[1] + n1[1] * o];
    const v = [v0[0] + miter[0] * o, v0[1] + miter[1] * o];
    const t = [t0[0] + n2[0] * o, t0[1] + n2[1] * o];
    const l1 = Math.hypot(v[0] - a[0], v[1] - a[1]);
    const l2 = Math.hypot(t[0] - v[0], t[1] - v[1]);
    return { a, v, t, l1, l2, count: 0 };
  });
  const sum = lines.reduce((s, l) => s + l.l1 + l.l2, 0);
  let left = n;
  lines.forEach((l, k) => {
    l.count = k === rows - 1 ? left : Math.round((n * (l.l1 + l.l2)) / sum);
    left -= l.count;
  });
  const out: Target[] = [];
  lines.forEach(({ a, v, t, l1, l2, count }, k) => {
    const shift = k % 2 === 0 ? -0.25 : 0.25;
    for (let j = 0; j < count; j++) {
      const f = Math.min(1, Math.max(0, (j + 0.5 + shift) / count));
      const s = f * (l1 + l2);
      const p =
        s <= l1
          ? [a[0] + ((v[0] - a[0]) * s) / l1, a[1] + ((v[1] - a[1]) * s) / l1]
          : [v[0] + ((t[0] - v[0]) * (s - l1)) / l2, v[1] + ((t[1] - v[1]) * (s - l1)) / l2];
      out.push({ x: p[0], y: p[1], t: f });
    }
  });
  return out.sort((p, q) => p.t - q.t);
}

type Ease = (u: number) => number;
const linear: Ease = (u) => u;
const easeOut: Ease = (u) => 1 - (1 - u) ** 3;
const easeIn: Ease = (u) => u * u * u;
const easeInOut: Ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const settle: Ease = (u) => 1 - (1 - u) ** 4;
const sweep: Ease = (u) => -(Math.cos(Math.PI * u) - 1) / 2;

interface Leg {
  at: number;
  d: number;
  to: number[];
  ease: Ease;
  lift?: number;
  peak?: number;
  peakAt?: number;
  c0?: number;
  c1?: number;
  die?: boolean;
}

interface Track {
  v: number[];
  legs: Leg[];
  end?: boolean;
}

interface Dot extends Track {
  key: string;
  cell: number;
  order: number;
  n: number;
  hx: number;
  hy: number;
  rnd: number[];
  t: number;
  dep: number;
  arr: number;
  bx: number;
  by: number;
}

interface Config {
  value: string;
  status: DotMatrixOTPStatus;
  length: number;
  breaks: number[];
  active: number;
  reduce: boolean;
  color: string;
  successColor: string;
}

const clock = () => performance.now();

function advance(tr: Track, now: number) {
  while (tr.legs.length > 0) {
    const leg = tr.legs[0];
    if (now < leg.at + leg.d) break;
    tr.v = leg.to.slice();
    if (leg.die) tr.end = true;
    tr.legs.shift();
  }
}

function sample(tr: Track, now: number, out: number[]) {
  advance(tr, now);
  const from = tr.v;
  const leg = tr.legs[0];
  if (!leg || now <= leg.at) {
    for (let i = 0; i < from.length; i++) out[i] = from[i];
    return;
  }
  const u = Math.min(1, (now - leg.at) / leg.d);
  const e = leg.ease(u);
  for (let i = 0; i < from.length; i++) out[i] = from[i] + (leg.to[i] - from[i]) * e;
  if (from.length < 9) return;
  if (leg.lift) {
    const cx = (from[X] + leg.to[X]) / 2;
    const cy = (from[Y] + leg.to[Y]) / 2 - leg.lift;
    const m = 1 - e;
    out[X] = m * m * from[X] + 2 * m * e * cx + e * e * leg.to[X];
    out[Y] = m * m * from[Y] + 2 * m * e * cy + e * e * leg.to[Y];
  }
  if (leg.peak !== undefined) {
    const at = leg.peakAt ?? 0.5;
    out[S] =
      u < at
        ? from[S] + (leg.peak - from[S]) * easeOut(u / at)
        : leg.peak + (leg.to[S] - leg.peak) * easeInOut((u - at) / (1 - at));
  }
  if (leg.c0 !== undefined || leg.c1 !== undefined) {
    const c0 = leg.c0 ?? 0;
    const c1 = leg.c1 ?? 1;
    const k = easeInOut(Math.min(1, Math.max(0, (u - c0) / (c1 - c0))));
    for (let i = LIT; i <= GLOW; i++) out[i] = from[i] + (leg.to[i] - from[i]) * k;
  }
}

function lastEnd(tr: Track, now: number) {
  const leg = tr.legs[tr.legs.length - 1];
  return leg ? Math.max(now, leg.at + leg.d) : now;
}

function to(tr: Track, now: number, target: number[], d: number, ease: Ease = easeOut, at = now) {
  const v = [...tr.v];
  sample(tr, now, v);
  tr.v = v;
  tr.legs = [{ at, d, to: target, ease }];
  tr.end = false;
}

function layout(length: number, breaks: number[]) {
  const xs: number[] = [];
  const seps: { x: number; after: number }[] = [];
  let x = 0;
  for (let i = 0; i < length; i++) {
    xs.push(x);
    x += CELL_W;
    if (i < length - 1) {
      x += GAP;
      if (breaks.includes(i)) {
        seps.push({ x, after: i });
        x += SEP_W + GAP;
      }
    }
  }
  return { xs, seps, w: x, cx: x / 2, cy: CELL_H / 2 };
}

type Layout = ReturnType<typeof layout>;

const mixInto = (o: number[], c: Rgba, k: number) => {
  o[0] += (c[0] - o[0]) * k;
  o[1] += (c[1] - o[1]) * k;
  o[2] += (c[2] - o[2]) * k;
  o[3] += (c[3] - o[3]) * k;
};

const rgba = (r: number, g: number, b: number, a: number) =>
  `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

interface Refs {
  canvas: HTMLCanvasElement;
  row: RefObject<HTMLDivElement | null>;
  cells: RefObject<(HTMLDivElement | null)[]>;
  label: RefObject<HTMLSpanElement | null>;
  cfg: RefObject<Config>;
}

function createEngine({ canvas, row, cells, label: labelEl, cfg }: Refs) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let dpr = 1;
  let cw = 0;
  let ch = 0;
  let lay: Layout = layout(0, []);
  let dark = false;
  let lit: Rgba = [0, 0, 0, 1];
  let ok: Rgba = [0, 0.5, 0.3, 1];
  let bad: Rgba = [0.8, 0.2, 0.2, 1];
  let unlit: Rgba = [0, 0, 0, 0.08];
  let sep: Rgba = [0, 0, 0, 0.25];
  const white: Rgba = [1, 1, 1, 1];
  const dots = new Map<string, Dot>();
  let ghosts: Dot[] = [];
  let frames: Track[] = [];
  let seps: Track[] = [];
  let carets: Track[] = [];
  const label: Track = { v: [0, 6, 8], legs: [] };
  let labelLeft = 0;
  let hl: { at: number; d: number } | null = null;
  let glitch: { at: number; d: number } | null = null;
  let shrinkAt = Number.POSITIVE_INFINITY;
  let blinkAt = 0;
  let applied: (Config & { layout: string }) | null = null;
  let raf = 0;
  let timer = 0;
  let visible = true;
  let shown = document.visibilityState !== "hidden";
  const frameOpacity: string[] = [];
  const pose = new Array<number>(9).fill(0);
  const colour = [0, 0, 0, 0];

  const readColors = () => {
    const c = cfg.current;
    lit = toRgba(c.color, canvas);
    ok = toRgba(c.successColor, canvas);
    bad = toRgba("var(--destructive)", canvas);
    const fg = toRgba("var(--foreground)", canvas);
    const bg = toRgba("var(--background)", canvas);
    dark = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] < 0.5;
    unlit = [fg[0], fg[1], fg[2], 0.08];
    sep = [fg[0], fg[1], fg[2], dark ? 0.3 : 0.26];
  };

  const makeDot = (key: string, cell: number, order: number, n: number, gx: number, gy: number): Dot => {
    const rng = createRng(key);
    const hx = lay.xs[cell] + GRID_X + gx * PITCH;
    const hy = GRID_Y + gy * PITCH;
    return {
      key,
      cell,
      order,
      n,
      hx,
      hy,
      rnd: Array.from({ length: 16 }, () => rng()),
      t: -1,
      dep: Number.POSITIVE_INFINITY,
      arr: Number.POSITIVE_INFINITY,
      bx: hx,
      by: hy,
      v: [hx, hy, 0.4, 1, 0, 0, 0, 0, 1],
      legs: [],
    };
  };

  const wanted = (value: string) => {
    const out = new Map<string, { cell: number; order: number; n: number; gx: number; gy: number }>();
    Array.from(value).forEach((digit, cell) => {
      const points = glyph(digit);
      points.forEach(([gx, gy], order) => {
        out.set(`${cell}:${digit}:${order}`, { cell, order, n: points.length, gx, gy });
      });
    });
    return out;
  };

  const render = (d: Dot, now: number, out: number[]) => {
    sample(d, now, out);
    if (glitch && now >= glitch.at && now < glitch.at + glitch.d) {
      const step = Math.floor((now - glitch.at) / 40) % 7;
      out[X] += (d.rnd[2 + step] - 0.5) * 2;
      out[Y] += (d.rnd[9 + step] - 0.5) * 2;
    }
    if (hl && d.t >= 0) {
      const p = (now - hl.at) / hl.d;
      if (p > 0 && p < 1) {
        const head = -HL_WIDTH + sweep(p) * (1 + 2 * HL_WIDTH);
        const q = Math.max(0, 1 - ((d.t - head) / HL_WIDTH) ** 2);
        const b = q * q;
        out[S] *= 1 + 0.5 * b;
        out[GLOW] = Math.max(out[GLOW], b);
      }
    }
    return out;
  };

  const snapshot = (d: Dot, now: number) => render(d, now, new Array<number>(9).fill(0));

  const retarget = (d: Dot, now: number, legs: Leg[]) => {
    d.v = snapshot(d, now);
    d.legs = legs;
    d.end = false;
  };

  const near = (d: Dot, p: number[]) => Math.hypot(p[X] - d.hx, p[Y] - d.hy) < 0.75;

  const dying = (d: Dot) => d.legs.some((l) => l.die);

  const enterLegs = (d: Dot, start: number, reduce: boolean, badness: number): Leg[] => {
    const target = [d.hx, d.hy, 1, 1, 1, 0, badness, 0, 1];
    if (reduce) return [{ at: start, d: QUICK, to: target, ease: linear }];
    const gap = d.n > 1 ? Math.min(TYPE_GAP, (TYPE_BUDGET - DOT_IN) / (d.n - 1)) : 0;
    return [
      { at: start + d.order * gap, d: DOT_IN, to: target, ease: easeOut, peak: 1.15, peakAt: 0.55, c0: 0, c1: 0.55 },
    ];
  };

  const exitLegs = (d: Dot, start: number, reduce: boolean, from: number[]): Leg[] => {
    const target = [d.hx, d.hy, reduce ? 1 : 0.4, 1, 0, from[OK], from[BAD], 0, 1];
    if (reduce) return [{ at: start, d: QUICK, to: target, ease: linear, die: true }];
    const gap = d.n > 1 ? (OUT_TOTAL - OUT_DOT) / (d.n - 1) : 0;
    return [{ at: start + (d.n - 1 - d.order) * gap, d: OUT_DOT, to: target, ease: easeOut, die: true }];
  };

  const ghost = (d: Dot, now: number) => {
    const p = snapshot(d, now);
    if (p[A] * p[LIT] < 0.02) return;
    const gone = p.slice();
    gone[A] = 0;
    ghosts.push({ ...d, key: "", v: p, legs: [{ at: now, d: FADE, to: gone, ease: linear, die: true }], end: false });
  };

  const drop = (d: Dot, now: number, reduce: boolean, after = now) => {
    if (dying(d)) return;
    const p = snapshot(d, now);
    const tail = d.legs[d.legs.length - 1];
    if (near(d, p) && after <= now) {
      d.v = p;
      d.legs = exitLegs(d, now, reduce, p);
      d.end = false;
      return;
    }
    if (tail && near(d, tail.to)) {
      d.legs.push(...exitLegs(d, Math.max(after, lastEnd(d, now)), reduce, tail.to));
      return;
    }
    if (near(d, p)) {
      d.v = p;
      d.legs = exitLegs(d, after, reduce, p);
      d.end = false;
      return;
    }
    const gone = p.slice();
    gone[A] = 0;
    d.v = p;
    d.legs = [{ at: now, d: FADE, to: gone, ease: linear, die: true }];
    d.end = false;
  };

  const fadeTo = (tr: Track, now: number, target: number, at: number, d = FADE) => {
    const tail = tr.legs[tr.legs.length - 1];
    if ((tail ? tail.to[0] : tr.v[0]) === target) return;
    to(tr, now, [target], d, linear, at);
  };

  const sepTime = (after: number, base: (cell: number) => number) => (base(after) + base(after + 1)) / 2;

  const planCells = (now: number, prev: DotMatrixOTPStatus, c: Config) => {
    const badness = c.status === "error" ? 1 : 0;
    const want = wanted(c.value);
    const fromSuccess = prev === "success";
    if (fromSuccess) {
      hl = null;
      to(label, now, [0, c.reduce ? 0 : 6, 0], c.reduce ? FADE : LABEL_OUT, c.reduce ? linear : easeIn);
    }
    if (c.status === "error" && prev !== "error" && !c.reduce) {
      glitch = { at: now, d: GLITCH };
      if (row.current) animate(row.current, { x: [0, -6, 5, -3, 2, 0] }, { duration: 0.32, ease: "easeOut" });
    } else if (c.status !== "error") glitch = null;

    if (fromSuccess && c.reduce) {
      for (const d of dots.values()) ghost(d, now);
      for (const d of [...dots.values()]) if (!want.has(d.key)) dots.delete(d.key);
      for (const [key, w] of want) {
        const d = dots.get(key) ?? makeDot(key, w.cell, w.order, w.n, w.gx, w.gy);
        dots.set(key, d);
        d.v = [d.hx, d.hy, 1, 0, 1, 0, badness, 0, 1];
        d.legs = [{ at: now, d: FADE, to: [d.hx, d.hy, 1, 1, 1, 0, badness, 0, 1], ease: linear }];
        d.end = false;
        d.t = -1;
        d.dep = Number.POSITIVE_INFINITY;
        d.arr = Number.POSITIVE_INFINITY;
      }
      for (const f of frames) fadeTo(f, now, 1, now);
      for (const s of seps) fadeTo(s, now, 1, now);
      shrinkAt = Number.POSITIVE_INFINITY;
      return;
    }

    const land = new Array<number>(c.length).fill(now);
    let base = (_cell: number) => now;
    if (fromSuccess) {
      const grow = now >= shrinkAt;
      const growEnd = now + (grow ? GROW : 0);
      base = (cell: number) => growEnd + (c.length - 1 - cell) * BACK_GAP;
      for (const d of dots.values()) {
        const p = snapshot(d, now);
        const home = [d.hx, d.hy, 1, 1, 1, 0, badness, 0, 1];
        const legs: Leg[] = [];
        let end = now + QUICK;
        if (near(d, p)) {
          legs.push({ at: now, d: QUICK, to: home, ease: easeOut });
        } else {
          let start = now;
          if (now >= d.arr) {
            if (grow) legs.push({ at: now, d: GROW, to: [d.bx, d.by, 1, 1, 1, 1, 0, 0, 1], ease: easeInOut });
            start = base(d.cell) + d.rnd[0] * BACK_JITTER;
          }
          legs.push({ at: start, d: BACK, to: home, ease: easeInOut, lift: d.rnd[1] * LIFT, c0: 0, c1: 0.6 });
          end = start + BACK;
        }
        if (d.cell < land.length) land[d.cell] = Math.max(land[d.cell], end);
        d.v = p;
        d.legs = legs;
        d.end = false;
        d.t = -1;
        d.dep = Number.POSITIVE_INFINITY;
        d.arr = Number.POSITIVE_INFINITY;
      }
      shrinkAt = Number.POSITIVE_INFINITY;
    }

    for (const d of dots.values()) {
      if (want.has(d.key)) continue;
      drop(d, now, c.reduce, fromSuccess ? (land[d.cell] ?? now) + 40 : now);
    }

    const fresh = new Map<number, number>();
    for (const [key, w] of want) {
      if (!dots.has(key) && !fresh.has(w.cell)) fresh.set(w.cell, fresh.size);
    }
    for (const [key, w] of want) {
      const d = dots.get(key);
      if (!d) {
        const nd = makeDot(key, w.cell, w.order, w.n, w.gx, w.gy);
        if (c.reduce) nd.v[S] = 1;
        nd.v[BAD] = badness;
        const start = Math.max(now + (fresh.get(w.cell) ?? 0) * PASTE_GAP, fromSuccess ? base(w.cell) : now);
        nd.legs = enterLegs(nd, start, c.reduce, badness);
        dots.set(key, nd);
        continue;
      }
      if (fromSuccess) continue;
      if (dying(d)) {
        retarget(d, now, [
          { at: now, d: c.reduce ? QUICK : DOT_IN, to: [d.hx, d.hy, 1, 1, 1, 0, badness, 0, 1], ease: easeOut },
        ]);
        continue;
      }
      if (d.legs.length > 0) {
        for (const leg of d.legs) leg.to[BAD] = badness;
      } else if (d.v[BAD] !== badness) {
        retarget(d, now, [
          { at: now, d: badness ? 100 : QUICK, to: [d.hx, d.hy, 1, 1, 1, 0, badness, 0, 1], ease: easeOut },
        ]);
      }
    }

    frames.forEach((f, i) => {
      fadeTo(f, now, 1, fromSuccess ? base(i) : now);
    });
    lay.seps.forEach((s, j) => {
      fadeTo(seps[j], now, 1, fromSuccess ? sepTime(s.after, base) : now);
    });
  };

  const planSuccess = (now: number, c: Config) => {
    glitch = null;
    const want = wanted(c.value);
    for (const d of dots.values()) if (!want.has(d.key)) drop(d, now, c.reduce);
    const fresh = new Map<number, number>();
    for (const [key, w] of want) {
      if (dots.has(key)) continue;
      if (!fresh.has(w.cell)) fresh.set(w.cell, fresh.size);
      const nd = makeDot(key, w.cell, w.order, w.n, w.gx, w.gy);
      if (c.reduce) nd.v[S] = 1;
      nd.legs = enterLegs(nd, now + (fresh.get(w.cell) ?? 0) * PASTE_GAP, c.reduce, 0);
      dots.set(key, nd);
    }
    const list = [...want.keys()]
      .map((k) => dots.get(k))
      .filter((d): d is Dot => d !== undefined)
      .sort((p, q) => p.cell - q.cell || p.order - q.order);
    const targets = checkTargets(list.length);
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;
    targets.forEach((t, i) => {
      minX = i === 0 ? t.x : Math.min(minX, t.x);
      maxX = i === 0 ? t.x : Math.max(maxX, t.x);
      minY = i === 0 ? t.y : Math.min(minY, t.y);
      maxY = i === 0 ? t.y : Math.max(maxY, t.y);
    });
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const k = SMALL_H / CHECK_H;
    const smallW = targets.length ? (maxX - minX) * k + 2 * RADIUS * 0.75 : 0;
    const labelW = labelEl.current?.offsetWidth ?? 0;
    const gap = smallW > 0 && labelW > 0 ? LABEL_GAP : 0;
    const left = lay.cx - (smallW + gap + labelW) / 2;
    const smallX = left + smallW / 2;
    labelLeft = left + smallW + gap;
    const place = (d: Dot, t: Target) => {
      d.bx = lay.cx + t.x - midX;
      d.by = lay.cy + t.y - midY;
      d.t = t.t;
      return [smallX + (t.x - midX) * k, lay.cy + (t.y - midY) * k, 0.75, 1, 1, 1, 0, 0, 0.2];
    };

    if (c.reduce) {
      for (const d of list) ghost(d, now);
      list.forEach((d, i) => {
        const small = place(d, targets[i]);
        d.dep = now;
        d.arr = now;
        d.v = small.slice();
        d.v[A] = 0;
        d.legs = [{ at: now, d: FADE, to: small, ease: linear }];
        d.end = false;
      });
      for (const f of frames) fadeTo(f, now, 0, now);
      for (const s of seps) fadeTo(s, now, 0, now);
      label.v = [0, 0, 0];
      label.legs = [{ at: now, d: FADE, to: [1, 0, 0], ease: linear }];
      hl = null;
      shrinkAt = now;
      return;
    }

    const departs = new Array<number>(c.length).fill(Number.POSITIVE_INFINITY);
    const plans = list.map((d) => {
      const p = snapshot(d, now);
      const home = near(d, p) && !dying(d);
      let dep = now;
      if (home) {
        dep = Math.max(now + d.cell * FLY_GAP + d.rnd[0] * FLY_JITTER, lastEnd(d, now));
        if (d.cell < departs.length) departs[d.cell] = Math.min(departs[d.cell], dep);
      }
      return { d, p, home, dep };
    });
    const lastLand = plans.reduce((m, q) => Math.max(m, q.dep + FLY), now);
    const hlAt = lastLand + HL_DELAY;
    shrinkAt = hlAt + HL + SHRINK_DELAY;
    hl = { at: hlAt, d: HL };
    plans.forEach(({ d, p, home, dep }, i) => {
      const small = place(d, targets[i]);
      d.dep = dep;
      d.arr = dep + FLY;
      const big = [d.bx, d.by, 1, 1, 1, 1, 0, 0, 1];
      const legs: Leg[] = [
        { at: dep, d: FLY, to: big, ease: easeInOut, lift: d.rnd[1] * LIFT, c0: 0.6, c1: 1 },
        { at: dep + FLY, d: POP, to: big, ease: linear, peak: 1.3, peakAt: 0.3 },
        { at: shrinkAt, d: SHRINK, to: small, ease: settle },
      ];
      if (home) {
        d.legs = d.legs.concat(legs);
      } else {
        d.v = p;
        d.legs = legs;
      }
      d.end = false;
    });
    const fallback = (cell: number) => (Number.isFinite(departs[cell]) ? departs[cell] : now + cell * FLY_GAP);
    frames.forEach((f, i) => {
      fadeTo(f, now, 0, Math.max(now, fallback(i)));
    });
    lay.seps.forEach((s, j) => {
      fadeTo(seps[j], now, 0, Math.max(now, sepTime(s.after, fallback)));
    });
    const lv = [...label.v];
    sample(label, now, lv);
    label.v = lv[0] < 0.02 ? [0, 6, 8] : lv;
    label.legs = [{ at: shrinkAt + LABEL_LAG, d: LABEL_IN, to: [1, 0, 0], ease: settle }];
  };

  const collapse = () => {
    const finish = (tr: Track) => {
      if (tr.legs.length === 0) return;
      tr.v = tr.legs[tr.legs.length - 1].to.slice();
      if (tr.legs.some((l) => l.die)) tr.end = true;
      tr.legs = [];
    };
    for (const d of dots.values()) finish(d);
    for (const [key, d] of dots) if (d.end) dots.delete(key);
    for (const tr of [...frames, ...seps, ...carets, label]) finish(tr);
    ghosts = [];
    hl = null;
    glitch = null;
    if (shrinkAt !== Number.POSITIVE_INFINITY) shrinkAt = Number.NEGATIVE_INFINITY;
  };

  const relayout = (c: Config) => {
    lay = layout(c.length, c.breaks);
    frames = Array.from({ length: c.length }, () => ({ v: [1], legs: [] }));
    seps = lay.seps.map(() => ({ v: [1], legs: [] }));
    carets = Array.from({ length: c.length }, () => ({ v: [0], legs: [] }));
    dots.clear();
    ghosts = [];
    frameOpacity.length = 0;
    shrinkAt = Number.POSITIVE_INFINITY;
  };

  const plan = (now: number, prev: DotMatrixOTPStatus, c: Config) => {
    if (c.status === "success") planSuccess(now, c);
    else planCells(now, prev, c);
  };

  const scalar = [0];
  const labelPose = [0, 0, 0];

  const draw = (now: number) => {
    const c = cfg.current;
    let busy = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const fo: number[] = [];
    frames.forEach((f, i) => {
      sample(f, now, scalar);
      if (f.legs.length) busy = true;
      fo.push(scalar[0]);
      const css = scalar[0] >= 0.999 ? "" : scalar[0].toFixed(3);
      const el = cells.current[i];
      if (el && frameOpacity[i] !== css) {
        el.style.opacity = css;
        frameOpacity[i] = css;
      }
    });
    lay.xs.forEach((x0, i) => {
      const o = fo[i] ?? 1;
      if (o < 0.01) return;
      ctx.fillStyle = rgba(unlit[0], unlit[1], unlit[2], unlit[3] * o);
      ctx.beginPath();
      for (let gy = 0; gy < 7; gy++) {
        for (let gx = 0; gx < 5; gx++) {
          const x = BLEED + x0 + GRID_X + gx * PITCH;
          const y = BLEED + GRID_Y + gy * PITCH;
          ctx.moveTo(x + RADIUS, y);
          ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    });
    lay.seps.forEach((s, j) => {
      sample(seps[j], now, scalar);
      if (seps[j].legs.length) busy = true;
      if (scalar[0] < 0.01) return;
      ctx.fillStyle = rgba(sep[0], sep[1], sep[2], sep[3] * scalar[0]);
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        const x = BLEED + s.x + SEP_W / 2 + k * PITCH;
        const y = BLEED + CELL_H / 2;
        ctx.moveTo(x + RADIUS, y);
        ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
      }
      ctx.fill();
    });
    const blinkOn = c.reduce || (now - blinkAt) % BLINK < BLINK * BLINK_ON;
    carets.forEach((tr, i) => {
      sample(tr, now, scalar);
      if (tr.legs.length) busy = true;
      const o = scalar[0] * (fo[i] ?? 1) * (blinkOn ? 1 : 0);
      if (o < 0.01) return;
      const y = BLEED + GRID_Y + 6 * PITCH;
      for (let gx = 0; gx < 5; gx++) {
        const x = BLEED + lay.xs[i] + GRID_X + gx * PITCH;
        if (dark) {
          ctx.fillStyle = rgba(lit[0], lit[1], lit[2], 0.12 * 0.7 * o);
          ctx.beginPath();
          ctx.arc(x, y, RADIUS * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = rgba(lit[0], lit[1], lit[2], lit[3] * 0.7 * o);
        ctx.beginPath();
        ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const drawn: { x: number; y: number; r: number; fill: string; glow: string }[] = [];
    const paint = (d: Dot) => {
      render(d, now, pose);
      if (d.legs.length) busy = true;
      colour[0] = lit[0];
      colour[1] = lit[1];
      colour[2] = lit[2];
      colour[3] = lit[3];
      if (pose[BAD] > 0) mixInto(colour, bad, Math.min(1, pose[BAD]));
      if (pose[OK] > 0) mixInto(colour, ok, Math.min(1, pose[OK]));
      if (pose[GLOW] > 0) mixInto(colour, white, Math.min(1, pose[GLOW]) * (dark ? 0.55 : 0.35));
      const l = Math.max(0, Math.min(1, pose[LIT]));
      const r = unlit[0] + (colour[0] - unlit[0]) * l;
      const g = unlit[1] + (colour[1] - unlit[1]) * l;
      const b = unlit[2] + (colour[2] - unlit[2]) * l;
      const a = (unlit[3] + (colour[3] - unlit[3]) * l) * pose[A];
      if (a < 0.005 || pose[S] <= 0) return;
      drawn.push({
        x: BLEED + pose[X],
        y: BLEED + pose[Y],
        r: RADIUS * pose[S],
        fill: rgba(r, g, b, a),
        glow: dark ? rgba(r, g, b, 0.12 * pose[A] * l * pose[HALO]) : "",
      });
    };
    for (const d of dots.values()) paint(d);
    for (const d of ghosts) paint(d);
    for (const [key, d] of dots) if (d.end) dots.delete(key);
    ghosts = ghosts.filter((d) => !d.end);
    if (dark) {
      for (const p of drawn) {
        ctx.fillStyle = p.glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const p of drawn) {
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    sample(label, now, labelPose);
    if (label.legs.length) busy = true;
    const el = labelEl.current;
    if (el) {
      const [o, blur, dx] = labelPose;
      el.style.opacity = o < 0.001 ? "0" : o.toFixed(3);
      el.style.filter = blur > 0.05 && o > 0.001 ? `blur(${blur.toFixed(2)}px)` : "";
      el.style.transform = `translate3d(${(labelLeft + dx).toFixed(2)}px,0,0)`;
    }
    if (hl && now < hl.at + hl.d) busy = true;
    if (glitch && now < glitch.at + glitch.d) busy = true;
    return busy;
  };

  const nextBlink = (now: number) => {
    if (cfg.current.reduce || !carets.some((tr) => tr.v[0] > 0)) return null;
    const phase = (now - blinkAt) % BLINK;
    const on = BLINK * BLINK_ON;
    return (phase < on ? on - phase : BLINK - phase) + 4;
  };

  const tick = (now: number) => {
    raf = 0;
    const busy = draw(now);
    if (!visible || !shown) return;
    if (busy) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const wait = nextBlink(now);
    if (wait !== null) timer = window.setTimeout(kick, wait);
  };

  const kick = () => {
    if (raf || !visible || !shown || cw === 0) return;
    window.clearTimeout(timer);
    raf = requestAnimationFrame(tick);
  };

  const update = () => {
    const c = cfg.current;
    const now = clock();
    const key = `${c.length}|${c.breaks.join(",")}`;
    const first = applied === null;
    if (!applied || applied.color !== c.color || applied.successColor !== c.successColor) readColors();
    if (!applied || applied.layout !== key) {
      relayout(c);
      plan(now, c.status, c);
      collapse();
    } else if (applied.value !== c.value || applied.status !== c.status) {
      plan(now, applied.status, c);
    }
    carets.forEach((tr, i) => {
      const target = i === c.active ? 1 : 0;
      const tail = tr.legs[tr.legs.length - 1];
      if ((tail ? tail.to[0] : tr.v[0]) !== target) to(tr, now, [target], target ? 90 : 70, linear);
    });
    if (!applied || c.active !== applied.active || applied.value !== c.value) blinkAt = now;
    if (first) collapse();
    applied = { ...c, layout: key };
    kick();
  };

  const resize = new ResizeObserver(() => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = canvas.clientWidth;
    ch = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    draw(clock());
    kick();
  });
  resize.observe(canvas);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
  });
  io.observe(canvas);
  const onVisibility = () => {
    shown = document.visibilityState !== "hidden";
    if (shown) kick();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const stopTheme = onThemeChange(() => {
    readColors();
    draw(clock());
    kick();
  }, canvas);

  return {
    update,
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      resize.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      stopTheme();
    },
  };
}

export function DotMatrixOTP({
  length = 6,
  value: valueProp,
  defaultValue = "",
  onChange,
  onComplete,
  groups,
  status = "idle",
  successLabel = "Verified",
  label,
  description,
  errorMessage,
  isDisabled = false,
  autoFocus,
  name,
  inputRef,
  color = "var(--foreground)",
  successColor = "var(--success)",
  className,
  id,
  "aria-label": ariaLabel,
  ...props
}: DotMatrixOTPProps) {
  const reduce = useReducedMotion() === true;
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const descId = `${autoId}-desc`;
  const [inner, setInner] = useState(() => sanitize(defaultValue, length));
  const value = valueProp !== undefined ? sanitize(valueProp, length) : inner;
  const [focused, setFocused] = useState(false);
  const [allSelected, setAllSelected] = useState(false);
  const locked = status === "success";
  const isError = status === "error";

  const rowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const cellsRef = useRef<(HTMLDivElement | null)[]>([]);
  const ownInput = useRef<HTMLInputElement | null>(null);
  const engine = useRef<ReturnType<typeof createEngine>>(null);

  const breaks: number[] = [];
  if (groups && groups.length > 1) {
    let at = 0;
    for (const g of groups.slice(0, -1)) {
      at += g;
      if (at > 0 && at < length) breaks.push(at - 1);
    }
  }
  const breakKey = breaks.join(",");

  const chars = Array.from(value);
  const active = focused && !locked && !isDisabled ? Math.min(chars.length, length - 1) : -1;
  const caret = active >= 0 && chars[active] === undefined ? active : -1;

  const cfg = useRef<Config>({ value, status, length, breaks, active: caret, reduce, color, successColor });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const e = createEngine({ canvas, row: rowRef, cells: cellsRef, label: labelRef, cfg });
    engine.current = e;
    e?.update();
    return () => {
      e?.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    cfg.current = {
      value,
      status,
      length,
      breaks: breakKey ? breakKey.split(",").map(Number) : [],
      active: caret,
      reduce,
      color,
      successColor,
    };
    engine.current?.update();
  }, [value, status, length, breakKey, caret, reduce, color, successColor]);

  const lastStatus = useRef(status);
  useEffect(() => {
    if (status === "error" && lastStatus.current !== "error") {
      const el = ownInput.current;
      if (el && document.activeElement === el) {
        el.select();
        setAllSelected(true);
      }
    }
    lastStatus.current = status;
  }, [status]);

  const setInput = useCallback(
    (el: HTMLInputElement | null) => {
      ownInput.current = el;
      if (typeof inputRef === "function") inputRef(el);
      else if (inputRef) inputRef.current = el;
    },
    [inputRef],
  );

  function commit(next: string) {
    if (next === value || locked) return;
    if (valueProp === undefined) setInner(next);
    onChange?.(next);
    if (next.length === length) onComplete?.(next);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    commit(sanitize(event.target.value, length));
  }

  function handleSelect(event: SyntheticEvent<HTMLInputElement>) {
    const el = event.currentTarget;
    const end = el.value.length;
    const whole = end > 0 && el.selectionStart === 0 && el.selectionEnd === end;
    setAllSelected(whole);
    if (!whole && (el.selectionStart !== end || el.selectionEnd !== end)) el.setSelectionRange(end, end);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const end = event.currentTarget.value.length;
      event.currentTarget.setSelectionRange(end, end);
      setAllSelected(false);
    }
  }

  const describedBy = (isError && errorMessage != null) || description != null ? descId : undefined;

  return (
    <div {...props} className={cn("inline-flex flex-col gap-1.5", isDisabled && "opacity-50", className)}>
      {label != null && (
        <label htmlFor={inputId} className="w-fit text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      <div ref={rowRef} className="group/otp relative flex w-fit items-center gap-1.5">
        <input
          ref={setInput}
          id={inputId}
          name={name}
          type="text"
          value={value}
          onChange={handleChange}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setAllSelected(false);
          }}
          disabled={isDisabled}
          readOnly={locked}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={ariaLabel}
          aria-invalid={isError || undefined}
          aria-describedby={describedBy}
          className="absolute inset-0 z-10 size-full cursor-text appearance-none border-0 bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed"
        />
        {Array.from({ length }, (_, i) => {
          const filled = chars[i] !== undefined;
          const isActive = i === active;
          return (
            <Fragment key={i}>
              <div
                ref={(el) => {
                  cellsRef.current[i] = el;
                }}
                aria-hidden="true"
                className={cn(
                  "h-[51px] w-[39px] shrink-0 rounded-lg border shadow-xs",
                  "transition-[border-color,box-shadow,background-color] duration-150 ease-settle",
                  allSelected && filled ? "bg-brand-soft" : "bg-card",
                  isActive
                    ? isError
                      ? "border-destructive ring-[3px] ring-destructive/25"
                      : "border-brand ring-[3px] ring-ring"
                    : "border-border group-hover/otp:border-border-strong",
                )}
              />
              {breaks.includes(i) && <span aria-hidden="true" className="h-[51px] w-4 shrink-0" />}
            </Fragment>
          );
        })}
        <span
          ref={labelRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-nowrap text-lg font-semibold tracking-tight text-foreground opacity-0"
        >
          {successLabel}
        </span>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 -left-6 h-[calc(100%+48px)] w-[calc(100%+48px)]"
        />
      </div>
      <span className="sr-only" aria-live="polite">
        {locked ? successLabel : null}
      </span>
      {isError && errorMessage != null ? (
        <p id={descId} className="flex items-start gap-1.5 text-[13px] leading-5 text-destructive">
          <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      ) : description != null ? (
        <p id={descId} className="text-[13px] leading-5 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function sanitize(raw: string, length: number) {
  return raw.normalize("NFKC").replace(/\D/g, "").slice(0, length);
}

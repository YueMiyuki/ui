"use client";

import { CircleAlert } from "lucide-react";
import { useReducedMotion } from "motion/react";
import {
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { cn } from "@/lib/utils";

export type DropletOTPStatus = "idle" | "success" | "error";

export interface DropletOTPProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  groups?: number[];
  status?: DropletOTPStatus;
  successLabel?: ReactNode;
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  isDisabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
}

const BW = 40;
const BH = 48;
const BR = 14;
const GAP = 6;
const SEP = 6;
const FULL_Y = 11;
const EMPTY_Y = 50;
const BRIM_Y = -6;
const REACH = 14;
const OVERLAP = 2;
const PILL_H = 40;
const PAD_ICON = 14;
const PAD_TEXT = 16;
const WAVE = 24;
const REST_AMP = 0.6;
const KICK_AMP = 3;
const SLIDE = 400;
const STAGGER = 120;
const MERGED = SLIDE + STAGGER;
const PILL_AT = MERGED + 60;
const RISE = 360;
const SINK_AT = MERGED - 40;
const SINK = 160;
const SINK_STEP = 30;
const CHECK_AT = 900;
const CHECK = 260;
const LABEL_AT = 980;
const LABEL = 300;
const END = LABEL_AT + LABEL;
const REVERSE = 1.6;
const WOBBLE = 360;
const DRAIN = 160;
const FADE = 150;
const PASTE = 40;
const MENISCUS = `M0 ${BH + 1}L0 ${BH - 5}Q${BW / 2} ${BH - 1} ${BW} ${BH - 5}L${BW} ${BH + 1}Z`;

const keyframes = `
@keyframes miyuki-droplet-otp-breathe { 0%, 100% { transform: scaleY(0.55); opacity: 0.5; } 50% { transform: scaleY(1); opacity: 1; } }
`;

interface Rect {
  l: number;
  r: number;
  t: number;
  b: number;
}

interface Surf {
  cx: number;
  hw: number;
  base: number;
  amp: number;
  phase: number;
  sy: number;
}

interface Geo {
  n: number;
  lefts: number[];
  gaps: number[];
  seps: number[];
  delays: number[];
  width: number;
}

interface Spr {
  x: number;
  v: number;
  to: number;
}

interface Tw {
  from: number;
  to: number;
  t0: number;
  dur: number;
}

interface Glyph {
  el: HTMLSpanElement | null;
  s: Spr;
  tw: Tw | null;
}

interface Drop {
  char: string;
  level: Spr;
  drain: Tw | null;
  squash: Spr;
  kick: number;
  phase: number;
  wob: number;
  glyphs: Glyph[];
  front: number;
  pending: { at: number; ch: string } | null;
  alpha: number;
  atw: Tw | null;
}

interface Nodes {
  row: HTMLDivElement;
  clip: SVGPathElement;
  body: SVGPathElement;
  beads: SVGGElement;
  water: SVGPathElement;
  surface: SVGPathElement;
  solid: SVGPathElement;
  pill: SVGPathElement;
  meniscus: SVGGElement;
  dots: (SVGCircleElement | null)[];
  still: (SVGGElement | null)[];
  slots: (HTMLDivElement | null)[];
  digits: (HTMLSpanElement | null)[][];
  check: SVGPathElement;
  label: HTMLSpanElement;
  content: HTMLDivElement;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;
const f = (v: number) => String(Math.round(v * 100) / 100);
const P = (x: number, y: number) => `${f(x)} ${f(y)}`;

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = ((ax * t + bx) * t + cx) * t - x;
      const d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
      t = clamp01(t - e / d);
    }
    return ((ay * t + by) * t + cy) * t;
  };
}

const slideEase = bezier(0.5, 0, 0.2, 1);

function settle(t: number, k: number, c: number) {
  if (t <= 0) return 0;
  const w = Math.sqrt(k);
  const z = c / (2 * w);
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

function spring(s: Spr, k: number, c: number, sec: number) {
  let left = sec;
  while (left > 1e-6) {
    const h = Math.min(left, 1 / 240);
    s.v += (-k * (s.x - s.to) - c * s.v) * h;
    s.x += s.v * h;
    left -= h;
  }
  if (Math.abs(s.x - s.to) < 5e-4 && Math.abs(s.v) < 5e-3) {
    s.x = s.to;
    s.v = 0;
    return false;
  }
  return true;
}

function envelope(since: number) {
  if (since < 0 || since > 1400) return 0;
  return ((1 - Math.exp(-since / 40)) * Math.exp(-since / 170)) / 0.548;
}

const WOB_T = [0, 0.3, 0.65, 1];
const WOB_X = [1, 1.08, 0.96, 1];
const WOB_Y = [1, 0.92, 1.04, 1];

function wobble(since: number): [number, number] {
  if (since <= 0 || since >= WOBBLE) return [1, 1];
  const k = since / WOBBLE;
  let s = 0;
  while (s < 2 && k > WOB_T[s + 1]) s++;
  const e = (1 - Math.cos((Math.PI * (k - WOB_T[s])) / (WOB_T[s + 1] - WOB_T[s]))) / 2;
  return [lerp(WOB_X[s], WOB_X[s + 1], e), lerp(WOB_Y[s], WOB_Y[s + 1], e)];
}

function neckOf(gap: number) {
  if (gap <= 0) return 1;
  if (gap >= REACH) return 0;
  return 1 - 0.9 * (gap / REACH) ** 0.7;
}

function activation(rest: number, gap: number) {
  return smooth(clamp01((Math.min(rest, REACH) - gap) / 4));
}

function attach(rect: Rect, rad: number, sx: number, sy: number, u: number) {
  const hw = (rect.r - rect.l) / 2;
  const cx = (rect.l + rect.r) / 2;
  const cy = (rect.t + rect.b) / 2;
  const side = Math.max(0, (rect.b - rect.t) / 2 - rad);
  const s = (side + (Math.PI / 2) * rad) * clamp01(u) ** 0.6;
  if (s <= side) return { x: cx + sx * hw, y: cy + sy * s, tx: 0, ty: -sy, arc: false };
  const a = (s - side) / rad;
  return {
    x: cx + sx * (hw - rad + rad * Math.cos(a)),
    y: cy + sy * (side + rad * Math.sin(a)),
    tx: sx * Math.sin(a),
    ty: -sy * Math.cos(a),
    arc: true,
  };
}

type Attach = ReturnType<typeof attach>;

function neckPoint(left: Rect, right: Rect, u: number, sy: number) {
  const cy = (left.t + left.b + right.t + right.b) / 4;
  const half = Math.min(left.b - left.t, right.b - right.t) / 2;
  return { x: (left.r + right.l) / 2, y: cy + sy * u * half };
}

function handles(a: Attach, nx: number, ny: number, sx: number) {
  const dx = Math.abs(nx - a.x);
  const dy = Math.abs(ny - a.y);
  let reach = Math.hypot(dx, dy);
  if (Math.abs(a.ty) > 1e-3) reach = Math.min(reach, dy / Math.abs(a.ty));
  if (Math.abs(a.tx) > 1e-3) reach = Math.min(reach, dx / Math.abs(a.tx));
  const k1 = 0.55 * reach;
  return [a.x + a.tx * k1, a.y + a.ty * k1, nx - sx * 0.55 * dx, ny];
}

function chainPath(rects: Rect[], u: number[], rad0: number) {
  const radius = (r: Rect) => Math.max(0, Math.min(rad0, (r.r - r.l) / 2, (r.b - r.t) / 2));
  let d = "";
  let a = 0;
  while (a < rects.length) {
    let b = a;
    while (b < rects.length - 1 && (u[b] ?? 0) > 1e-4) b++;
    const first = rects[a];
    const r0 = radius(first);
    d += `M${P(first.l, first.t + r0)}A${f(r0)} ${f(r0)} 0 0 1 ${P(first.l + r0, first.t)}`;
    for (let i = a; i <= b; i++) {
      const R = rects[i];
      const r = radius(R);
      const arc = `A${f(r)} ${f(r)} 0 0 1 `;
      if (i > a) {
        const at = attach(R, r, -1, -1, u[i - 1]);
        if (!at.arc) d += `L${P(R.l, R.t + r)}`;
        d += arc + P(R.l + r, R.t);
      }
      d += `L${P(R.r - r, R.t)}`;
      if (i < b) {
        const at = attach(R, r, 1, -1, u[i]);
        d += at.arc ? arc + P(at.x, at.y) : `${arc}${P(R.r, R.t + r)}L${P(at.x, at.y)}`;
        const next = rects[i + 1];
        const to = attach(next, radius(next), -1, -1, u[i]);
        const nk = neckPoint(R, next, u[i], -1);
        const h1 = handles(at, nk.x, nk.y, 1);
        const h2 = handles(to, nk.x, nk.y, -1);
        d += `C${P(h1[0], h1[1])} ${P(h1[2], h1[3])} ${P(nk.x, nk.y)}`;
        d += `C${P(h2[2], h2[3])} ${P(h2[0], h2[1])} ${P(to.x, to.y)}`;
      } else {
        d += `${arc}${P(R.r, R.t + r)}L${P(R.r, R.b - r)}${arc}${P(R.r - r, R.b)}`;
      }
    }
    for (let i = b; i >= a; i--) {
      const R = rects[i];
      const r = radius(R);
      const arc = `A${f(r)} ${f(r)} 0 0 1 `;
      if (i < b) {
        const at = attach(R, r, 1, 1, u[i]);
        if (!at.arc) d += `L${P(R.r, R.b - r)}`;
        d += arc + P(R.r - r, R.b);
      }
      d += `L${P(R.l + r, R.b)}`;
      if (i > a) {
        const at = attach(R, r, -1, 1, u[i - 1]);
        d += at.arc ? arc + P(at.x, at.y) : `${arc}${P(R.l, R.b - r)}L${P(at.x, at.y)}`;
        const prev = rects[i - 1];
        const to = attach(prev, radius(prev), 1, 1, u[i - 1]);
        const nk = neckPoint(prev, R, u[i - 1], 1);
        const h1 = handles(at, nk.x, nk.y, -1);
        const h2 = handles(to, nk.x, nk.y, 1);
        d += `C${P(h1[0], h1[1])} ${P(h1[2], h1[3])} ${P(nk.x, nk.y)}`;
        d += `C${P(h2[2], h2[3])} ${P(h2[0], h2[1])} ${P(to.x, to.y)}`;
      } else {
        d += `${arc}${P(R.l, R.b - r)}Z`;
      }
    }
    a = b + 1;
  }
  return d;
}

function waterPaths(surfs: Surf[], x0: number, x1: number): [string, string] {
  const steps = Math.max(2, Math.ceil((x1 - x0) / 2));
  let body = `M${P(x0, BH + 6)}`;
  let line = "";
  for (let s = 0; s <= steps; s++) {
    const x = x0 + ((x1 - x0) * s) / steps;
    let ws = 0;
    let ys = 0;
    let near = Number.POSITIVE_INFINITY;
    let nearY = EMPTY_Y;
    for (const b of surfs) {
      const q = (x - b.cx) / (b.hw * 0.95);
      const q2 = q * q;
      const q4 = q2 * q2;
      const w = Math.exp(-(q4 * q4));
      const local = b.base + b.amp * Math.sin(((x - b.cx + b.hw) * Math.PI * 2) / WAVE + b.phase);
      const y = BH - (BH - local) * b.sy;
      ws += w;
      ys += w * y;
      if (Math.abs(q) < near) {
        near = Math.abs(q);
        nearY = y;
      }
    }
    const y = ws > 1e-20 ? ys / ws : nearY;
    body += `L${P(x, y)}`;
    line += `${s === 0 ? "M" : "L"}${P(x, y)}`;
  }
  body += `L${P(x1, BH + 6)}Z`;
  return [body, line];
}

function layout(length: number, groups: number[] | undefined): Geo {
  const n = Math.max(1, Math.floor(length));
  const breaks = new Set<number>();
  if (groups && groups.length > 1) {
    let at = 0;
    for (const g of groups.slice(0, -1)) {
      at += g;
      if (at > 0 && at < n) breaks.add(at - 1);
    }
  }
  const lefts: number[] = [];
  const gaps: number[] = [];
  const seps: number[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    lefts.push(x);
    x += BW;
    if (i < n - 1) {
      const sep = breaks.has(i);
      if (sep) seps.push(i);
      const g = sep ? GAP * 2 + SEP : GAP;
      gaps.push(g);
      x += g;
    }
  }
  const c = (n - 2) / 2;
  const delays = gaps.map((_, k) => (c > 0 ? (1 - Math.abs(k - c) / c) * STAGGER : 0));
  return { n, lefts, gaps, seps, delays, width: x };
}

function stillShapes(geo: Geo, chars: string[], phases: number[]) {
  const rects = geo.lefts.map((l) => ({ l, r: l + BW, t: 0, b: BH }));
  const surfs = geo.lefts.map((l, i) => ({
    cx: l + BW / 2,
    hw: BW / 2,
    base: chars[i] ? FULL_Y : EMPTY_Y,
    amp: REST_AMP,
    phase: phases[i],
    sy: 1,
  }));
  const [water, line] = waterPaths(surfs, -2, geo.width + 2);
  const beads = geo.lefts.map((l, i) => waterPaths([{ ...surfs[i], base: FULL_Y }], l - 1, l + BW + 1));
  return { outline: chainPath(rects, [], BR), water, line, beads };
}

function sanitize(raw: string, length: number) {
  return Array.from(raw.normalize("NFKC").replace(/\D/g, "")).slice(0, length).join("");
}

function createEngine(nodes: Nodes, geo: Geo, phases: number[]) {
  const { n } = geo;
  const restCx = geo.lefts.map((l) => l + BW / 2);
  let clock = 0;
  let last = -1;
  let raf = 0;
  let hidden = document.hidden;
  let onScreen = true;
  let reduced = false;
  let status: DropletOTPStatus = "idle";
  let S = 0;
  let dir = 0;
  let fade = 0;
  let fadeTw: Tw | null = null;
  let active = -1;
  let pillW = 120;
  let shake: Animation | null = null;
  const drops: Drop[] = restCx.map((_, i) => ({
    char: "",
    level: { x: 0, v: 0, to: 0 },
    drain: null,
    squash: { x: 0, v: 0, to: 0 },
    kick: -1e9,
    phase: phases[i],
    wob: -1e9,
    glyphs: [0, 1].map((j) => ({ el: nodes.digits[i]?.[j] ?? null, s: { x: 0, v: 0, to: 0 }, tw: null })),
    front: 0,
    pending: null,
    alpha: 0,
    atw: null,
  }));

  const tween = (tw: Tw): [number, boolean] => {
    const k = clamp01((clock - tw.t0) / tw.dur);
    return [lerp(tw.from, tw.to, inOut(k)), k >= 1];
  };

  function leave(g: Glyph) {
    g.s.to = 0;
    g.s.v = 0;
    g.tw = { from: g.s.x, to: 0, t0: clock, dur: reduced ? FADE : DRAIN };
  }

  function enter(d: Drop, ch: string) {
    const cur = d.glyphs[d.front];
    if (cur.s.x > 1e-3 || cur.s.to > 0) leave(cur);
    d.front = 1 - d.front;
    const g = d.glyphs[d.front];
    if (g.el) g.el.textContent = ch;
    g.s = { x: 0, v: 0, to: 1 };
    g.tw = reduced ? { from: 0, to: 1, t0: clock, dur: FADE } : null;
  }

  function fill(i: number, ch: string) {
    const d = drops[i];
    d.char = ch;
    d.drain = null;
    d.level.to = 1;
    if (reduced) {
      d.level.x = 1;
      d.level.v = 0;
      d.atw = { from: d.alpha, to: 1, t0: clock, dur: FADE };
    } else {
      d.kick = clock;
      d.squash.v = 34;
    }
    enter(d, ch);
  }

  function drain(i: number) {
    const d = drops[i];
    d.char = "";
    d.level.to = 0;
    const g = d.glyphs[d.front];
    if (reduced ? fade > 0.01 : S > SINK_AT + 100) {
      g.tw = null;
      g.s = { x: 0, v: 0, to: 0 };
      d.alpha = 0;
      d.atw = null;
    } else leave(g);
    if (reduced) d.atw = { from: d.alpha, to: 0, t0: clock, dur: FADE };
    else d.drain = { from: d.level.x, to: 0, t0: clock, dur: DRAIN };
  }

  function snap(i: number, ch: string) {
    const d = drops[i];
    const on = ch ? 1 : 0;
    d.pending = null;
    d.char = ch;
    d.drain = null;
    d.level = { x: on, v: 0, to: on };
    d.squash = { x: 0, v: 0, to: 0 };
    d.alpha = on;
    d.atw = null;
    d.glyphs.forEach((g, j) => {
      const show = j === d.front && on === 1;
      g.tw = null;
      g.s = { x: show ? 1 : 0, v: 0, to: show ? 1 : 0 };
      if (show && g.el) g.el.textContent = ch;
    });
  }

  function step(dt: number) {
    const sec = dt / 1000;
    let moving = false;
    if (reduced) {
      if (fadeTw) {
        const [v, done] = tween(fadeTw);
        fade = v;
        if (done) fadeTw = null;
        else moving = true;
      }
    } else if (dir > 0 && S < END) {
      S = Math.min(END, S + dt);
      moving = true;
    } else if (dir < 0 && S > 0) {
      S = Math.max(0, S - dt * REVERSE);
      moving = true;
    }
    drops.forEach((d, i) => {
      if (d.pending && clock >= d.pending.at) {
        const ch = d.pending.ch;
        d.pending = null;
        fill(i, ch);
      }
      if (d.pending) moving = true;
      if (d.drain) {
        const [v, done] = tween(d.drain);
        d.level.x = v;
        d.level.v = 0;
        if (done) d.drain = null;
        else moving = true;
      } else if (spring(d.level, 300, 18, sec)) moving = true;
      if (spring(d.squash, 500, 15, sec)) moving = true;
      const since = clock - d.kick;
      if (since < 1400) {
        d.phase += sec * 10 * envelope(since);
        moving = true;
      }
      if (clock - d.wob < WOBBLE) moving = true;
      if (d.atw) {
        const [v, done] = tween(d.atw);
        d.alpha = v;
        if (done) d.atw = null;
        else moving = true;
      }
      for (const g of d.glyphs) {
        if (g.tw) {
          const [v, done] = tween(g.tw);
          g.s.x = v;
          if (done) g.tw = null;
          else moving = true;
        } else if (spring(g.s, 420, 34, sec)) moving = true;
      }
    });
    return moving;
  }

  function draw() {
    const mid = geo.width / 2;
    const c = !reduced && S > MERGED ? inOut(clamp01((S - PILL_AT - 40) / 300)) : 0;
    let cx: number[];
    let rects: Rect[];
    let outline: string;
    let x0: number;
    let x1: number;
    const sxs: number[] = [];
    const sys: number[] = [];
    if (reduced) {
      cx = restCx;
      rects = cx.map((x) => ({ l: x - BW / 2, r: x + BW / 2, t: 0, b: BH }));
      for (let i = 0; i < n; i++) {
        sxs.push(1);
        sys.push(1);
      }
      outline = chainPath(rects, [], BR);
      x0 = -2;
      x1 = geo.width + 2;
    } else {
      const gaps = geo.gaps.map((g0, k) => g0 + (-OVERLAP - g0) * slideEase(clamp01((S - geo.delays[k]) / SLIDE)));
      const total = n * BW + gaps.reduce((s, g) => s + g, 0);
      let x = mid - total / 2;
      cx = [];
      for (let i = 0; i < n; i++) {
        cx.push(x + BW / 2);
        x += BW + (gaps[i] ?? 0);
      }
      const supp = 1 - clamp01(S / 300);
      rects = cx.map((px, i) => {
        const d = drops[i];
        const [wx, wy] = wobble(clock - d.wob);
        const q = d.squash.x * supp;
        const sx = (1 + 0.05 * q) * (1 + (wx - 1) * supp);
        const sy = (1 - 0.08 * q) * (1 + (wy - 1) * supp);
        sxs.push(sx);
        sys.push(sy);
        return { l: px - (BW * sx) / 2, r: px + (BW * sx) / 2, t: BH - BH * sy, b: BH };
      });
      if (S > MERGED) {
        const p = settle((S - PILL_AT) / 1000, 170, 22);
        const capW = n * BW - (n - 1) * OVERLAP;
        const half = lerp(capW, pillW, p) / 2;
        const top = lerp(0, (BH - PILL_H) / 2, p);
        outline = chainPath([{ l: mid - half, r: mid + half, t: top, b: BH - top }], [], lerp(BR, PILL_H / 2, p));
        const k = (2 * half) / capW;
        cx = cx.map((px) => mid + (px - mid) * k);
        x0 = mid - half - 2;
        x1 = mid + half + 2;
      } else {
        const u = gaps.map((g, k) => activation(geo.gaps[k], g) * neckOf(g));
        outline = chainPath(rects, u, BR);
        x0 = rects[0].l - 2;
        x1 = rects[n - 1].r + 2;
      }
    }
    nodes.clip.setAttribute("d", outline);
    nodes.body.setAttribute("d", outline);
    nodes.body.style.opacity = String(1 - c);
    if (reduced) {
      nodes.water.setAttribute("d", "");
      nodes.surface.setAttribute("d", "");
      nodes.solid.setAttribute("d", "");
      nodes.still.forEach((g, i) => {
        if (g) g.style.opacity = String(drops[i].alpha);
      });
      nodes.beads.style.opacity = String(1 - fade);
      nodes.pill.setAttribute(
        "d",
        chainPath(
          [{ l: mid - pillW / 2, r: mid + pillW / 2, t: (BH - PILL_H) / 2, b: (BH + PILL_H) / 2 }],
          [],
          PILL_H / 2,
        ),
      );
      nodes.pill.style.opacity = String(fade);
    } else {
      const hold = inOut(clamp01(S / 200));
      const brim = inOut(clamp01((S - PILL_AT) / RISE));
      const surfs = drops.map((d, i) => ({
        cx: cx[i],
        hw: S > MERGED ? BW / 2 : (BW * sxs[i]) / 2,
        base: lerp(lerp(EMPTY_Y, FULL_Y, lerp(d.level.x, 1, hold)), BRIM_Y, brim),
        amp: REST_AMP + (KICK_AMP - REST_AMP) * envelope(clock - d.kick),
        phase: d.phase,
        sy: S > MERGED ? 1 : sys[i],
      }));
      const [body, line] = waterPaths(surfs, x0, x1);
      nodes.water.setAttribute("d", body);
      nodes.surface.setAttribute("d", line);
      nodes.surface.style.opacity = String(1 - c);
      nodes.solid.setAttribute("d", c > 0 ? body : "");
      nodes.solid.style.opacity = String(c);
      for (const g of nodes.still) if (g) g.style.opacity = "0";
      nodes.beads.style.opacity = "1";
      nodes.pill.style.opacity = "0";
    }
    const dotFade = reduced ? 1 : 1 - clamp01(S / 240);
    geo.seps.forEach((k, j) => {
      const dot = nodes.dots[j];
      if (!dot) return;
      dot.setAttribute("cx", f((cx[k] + cx[k + 1]) / 2));
      dot.style.opacity = String(dotFade);
    });
    for (let i = 0; i < n; i++) {
      const slot = nodes.slots[i];
      if (slot) {
        const sx = S > MERGED ? 1 : sxs[i];
        const sy = S > MERGED ? 1 : sys[i];
        slot.style.transform = `translate(${f(cx[i] - restCx[i])}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      }
      const sink = reduced ? 0 : easeIn(clamp01((S - SINK_AT - SINK_STEP * i) / SINK));
      for (const g of drops[i].glyphs) {
        if (!g.el) continue;
        const o = clamp01(g.s.x) * (1 - sink) * (reduced ? 1 - fade : 1);
        const y = reduced ? 0 : 10 * (1 - g.s.x) + 8 * sink;
        g.el.style.opacity = o.toFixed(3);
        g.el.style.transform = `translateY(${f(y)}px)`;
      }
    }
    if (active >= 0 && active < n) nodes.meniscus.setAttribute("transform", `translate(${f(cx[active] - BW / 2)} 0)`);
    const drawn = reduced ? (fade > 0 ? 1 : 0) : easeOut(clamp01((S - CHECK_AT) / CHECK));
    nodes.check.style.strokeDashoffset = String(1 - drawn);
    nodes.check.style.opacity = String(reduced ? fade : drawn > 0 ? 1 : 0);
    const shown = reduced ? fade : easeOut(clamp01((S - LABEL_AT) / LABEL));
    nodes.label.style.opacity = String(shown);
    nodes.label.style.transform = reduced ? "" : `translateX(${f(-6 * (1 - shown))}px)`;
  }

  function frame(ts: number) {
    raf = 0;
    const dt = last < 0 ? 16 : Math.min(50, Math.max(0, ts - last));
    last = ts;
    clock += dt;
    const moving = step(dt);
    draw();
    if (moving) schedule();
    else last = -1;
  }

  function schedule() {
    if (raf || hidden || !onScreen) return;
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = -1;
  }

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
    if (onScreen) schedule();
    else pause();
  });
  io.observe(nodes.row);
  const onVisibility = () => {
    hidden = document.hidden;
    if (hidden) pause();
    else schedule();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(() => {
    pillW = nodes.content.offsetWidth + PAD_ICON + PAD_TEXT;
    if (S > MERGED || fade > 0) {
      if (raf) return;
      draw();
    }
  });
  ro.observe(nodes.content);

  return {
    setReduced(next: boolean) {
      if (next === reduced) return;
      reduced = next;
      drops.forEach((d, i) => {
        snap(i, d.pending ? d.pending.ch : d.char);
      });
      S = status === "success" ? END : 0;
      dir = 0;
      fade = S > 0 ? 1 : 0;
      fadeTw = null;
      draw();
    },
    setValue(chars: string[], instant: boolean) {
      const fills: number[] = [];
      for (let i = 0; i < n; i++) {
        const d = drops[i];
        const next = chars[i] ?? "";
        if (next === (d.pending ? d.pending.ch : d.char)) continue;
        if (instant) snap(i, next);
        else if (next) fills.push(i);
        else {
          d.pending = null;
          if (d.char) drain(i);
        }
      }
      fills.forEach((i, k) => {
        if (k === 0) {
          drops[i].pending = null;
          fill(i, chars[i]);
        } else drops[i].pending = { at: clock + k * PASTE, ch: chars[i] };
      });
      if (instant) draw();
      else schedule();
    },
    setStatus(next: DropletOTPStatus, instant: boolean) {
      if (next === status && !instant) return;
      const prev = status;
      status = next;
      const on = next === "success";
      if (instant) {
        S = on ? END : 0;
        dir = 0;
        fade = on ? 1 : 0;
        fadeTw = null;
        draw();
        return;
      }
      if (on) dir = 1;
      else if (prev === "success") dir = -1;
      if (reduced && (on || prev === "success")) fadeTw = { from: fade, to: on ? 1 : 0, t0: clock, dur: 200 };
      if (next === "error" && !reduced) {
        drops.forEach((d, i) => {
          d.wob = clock + i * 40;
        });
        shake?.cancel();
        shake = nodes.row.animate(
          [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 320, easing: "ease-out" },
        );
      }
      schedule();
    },
    setActive(next: number) {
      active = next;
      if (!raf) draw();
    },
    destroy() {
      pause();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      shake?.cancel();
    },
  };
}

type Engine = ReturnType<typeof createEngine>;

export function DropletOTP({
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
  className,
  id,
  "aria-label": ariaLabel,
  ...props
}: DropletOTPProps) {
  const reduce = useReducedMotion() ?? false;
  const autoId = useId();
  const clipId = `miyuki-droplet-otp-${autoId.replace(/[^\w-]/g, "")}`;
  const inputId = id ?? `${autoId}-input`;
  const descId = `${autoId}-desc`;

  const [inner, setInner] = useState(() => sanitize(defaultValue, length));
  const value = valueProp !== undefined ? sanitize(valueProp, length) : inner;
  const [focused, setFocused] = useState(false);
  const [allSelected, setAllSelected] = useState(false);
  const [initial] = useState(() => Array.from(value));

  const groupsKey = groups?.join(",") ?? "";
  const geo = useMemo(() => layout(length, groups), [length, groupsKey]);
  const phases = useMemo(() => {
    const rng = createRng(`droplet-otp-${geo.n}`);
    return geo.lefts.map(() => rng.range(0, Math.PI * 2));
  }, [geo]);
  const still = useMemo(() => stillShapes(geo, initial, phases), [geo, phases]);

  const chars = Array.from(value);
  const success = status === "success";
  const error = status === "error";
  const active = focused && !success ? Math.min(chars.length, geo.n - 1) : -1;
  const showMeniscus = active >= 0 && !chars[active];

  const ownInput = useRef<HTMLInputElement | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<SVGPathElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const beadsRef = useRef<SVGGElement>(null);
  const waterRef = useRef<SVGPathElement>(null);
  const surfaceRef = useRef<SVGPathElement>(null);
  const solidRef = useRef<SVGPathElement>(null);
  const pillRef = useRef<SVGPathElement>(null);
  const meniscusRef = useRef<SVGGElement>(null);
  const checkRef = useRef<SVGPathElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const stillRefs = useRef<(SVGGElement | null)[]>([]);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const digitRefs = useRef<(HTMLSpanElement | null)[][]>([]);
  const engine = useRef<Engine | null>(null);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (
      !row ||
      !clipRef.current ||
      !bodyRef.current ||
      !beadsRef.current ||
      !waterRef.current ||
      !surfaceRef.current ||
      !solidRef.current ||
      !pillRef.current ||
      !meniscusRef.current ||
      !checkRef.current ||
      !labelRef.current ||
      !contentRef.current
    )
      return;
    const e = createEngine(
      {
        row,
        clip: clipRef.current,
        body: bodyRef.current,
        beads: beadsRef.current,
        water: waterRef.current,
        surface: surfaceRef.current,
        solid: solidRef.current,
        pill: pillRef.current,
        meniscus: meniscusRef.current,
        dots: dotRefs.current.slice(0, geo.seps.length),
        still: stillRefs.current.slice(0, geo.n),
        slots: slotRefs.current.slice(0, geo.n),
        digits: digitRefs.current.slice(0, geo.n),
        check: checkRef.current,
        label: labelRef.current,
        content: contentRef.current,
      },
      geo,
      phases,
    );
    e.setReduced(reduce);
    e.setValue(chars, true);
    e.setStatus(status, true);
    e.setActive(active);
    engine.current = e;
    return () => {
      e.destroy();
      engine.current = null;
    };
  }, [geo, phases]);

  useLayoutEffect(() => {
    engine.current?.setReduced(reduce);
  }, [reduce]);

  useLayoutEffect(() => {
    engine.current?.setValue(chars, false);
  }, [value]);

  useLayoutEffect(() => {
    engine.current?.setStatus(status, false);
  }, [status]);

  useLayoutEffect(() => {
    engine.current?.setActive(active);
  }, [active]);

  useEffect(() => {
    if (status !== "error") return;
    const el = ownInput.current;
    if (el && document.activeElement === el) el.setSelectionRange(0, el.value.length);
  }, [status]);

  function setInput(el: HTMLInputElement | null) {
    ownInput.current = el;
    if (typeof inputRef === "function") inputRef(el);
    else if (inputRef) inputRef.current = el;
  }

  function commit(next: string) {
    if (next === value) return;
    if (valueProp === undefined) setInner(next);
    onChange?.(next);
    if (next.length === geo.n) onComplete?.(next);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    if (success) return;
    commit(sanitize(event.target.value, geo.n));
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

  const describedBy = (error && errorMessage != null) || description != null ? descId : undefined;
  const waterTone = error ? "fill-destructive/18 dark:fill-destructive/24" : "fill-brand/18 dark:fill-brand/24";
  const lineTone = error ? "stroke-destructive/55" : "stroke-brand/55";

  return (
    <div {...props} className={cn("inline-flex flex-col gap-1.5", isDisabled && "opacity-50", className)}>
      <style href="miyuki-droplet-otp" precedence="miyuki">
        {keyframes}
      </style>
      {label != null && (
        <label htmlFor={inputId} className="w-fit text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      <div ref={rowRef} className="group/drop relative shrink-0" style={{ width: geo.width, height: BH }}>
        <svg
          aria-hidden="true"
          width={geo.width}
          height={BH}
          viewBox={`0 0 ${geo.width} ${BH}`}
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          <defs>
            <clipPath id={clipId}>
              <path ref={clipRef} d={still.outline} />
            </clipPath>
          </defs>
          <g ref={beadsRef}>
            {geo.seps.map((k, j) => (
              <circle
                key={k}
                ref={(el) => {
                  dotRefs.current[j] = el;
                }}
                cx={geo.lefts[k] + BW + geo.gaps[k] / 2}
                cy={BH / 2}
                r={2}
                className="fill-brand"
              />
            ))}
            <path
              ref={bodyRef}
              d={still.outline}
              clipPath={`url(#${clipId})`}
              strokeWidth={2}
              className="fill-muted stroke-border transition-[stroke] duration-150 group-hover/drop:stroke-border-strong"
            />
            <g clipPath={`url(#${clipId})`}>
              <path ref={waterRef} d={still.water} className={cn("transition-[fill] duration-200", waterTone)} />
              {still.beads.map(([body, line], i) => (
                <g
                  key={i}
                  ref={(el) => {
                    stillRefs.current[i] = el;
                  }}
                  style={{ opacity: 0 }}
                >
                  <path d={body} className={cn("transition-[fill] duration-200", waterTone)} />
                  <path
                    d={line}
                    fill="none"
                    strokeWidth={1.25}
                    strokeLinecap="round"
                    className={cn("transition-[stroke] duration-200", lineTone)}
                  />
                </g>
              ))}
              <path
                ref={surfaceRef}
                d={still.line}
                fill="none"
                strokeWidth={1.25}
                strokeLinecap="round"
                className={cn("transition-[stroke] duration-200", lineTone)}
              />
              <path ref={solidRef} className="fill-success" style={{ opacity: 0 }} />
              <g ref={meniscusRef}>
                <path
                  d={MENISCUS}
                  className={cn(
                    "origin-bottom fill-brand/70 [transform-box:fill-box]",
                    "animate-[miyuki-droplet-otp-breathe_1.2s_ease-in-out_infinite] motion-reduce:animate-none",
                    showMeniscus ? "visible" : "invisible",
                  )}
                />
              </g>
            </g>
          </g>
          <path ref={pillRef} className="fill-success" style={{ opacity: 0 }} />
        </svg>
        {geo.lefts.map((left, i) => {
          const isActive = i === active;
          return (
            <div
              key={i}
              ref={(el) => {
                slotRefs.current[i] = el;
              }}
              aria-hidden="true"
              className={cn(
                "absolute top-0 origin-bottom rounded-[14px] transition-[box-shadow,background-color] duration-150 ease-settle",
                isActive && "ring-[3px]",
                isActive && (error ? "ring-destructive/25" : "ring-ring"),
                allSelected && chars[i] && !error && !success && "bg-brand/12",
              )}
              style={{ left, width: BW, height: BH }}
            >
              {[0, 1].map((j) => (
                <span
                  key={j}
                  ref={(el) => {
                    digitRefs.current[i] ??= [];
                    digitRefs.current[i][j] = el;
                  }}
                  className={cn(
                    "absolute inset-0 flex items-center justify-center text-xl font-semibold tabular-nums transition-colors duration-150",
                    error ? "text-destructive-strong" : "text-foreground",
                  )}
                  style={{ opacity: j === 0 && initial[i] ? 1 : 0 }}
                >
                  {j === 0 ? initial[i] : null}
                </span>
              ))}
            </div>
          );
        })}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div ref={contentRef} className="flex -translate-x-px items-center gap-1.5">
            <svg width={14} height={12} viewBox="0 0 14 12" fill="none" className="shrink-0 overflow-visible">
              <path
                ref={checkRef}
                d="M1.6 6.3 5.1 9.8 12.4 2.2"
                pathLength={1}
                strokeDasharray="1"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-success-foreground"
                style={{ opacity: 0, strokeDashoffset: 1 }}
              />
            </svg>
            <span
              ref={labelRef}
              className="whitespace-nowrap text-sm font-medium text-success-foreground"
              style={{ opacity: 0 }}
            >
              {successLabel}
            </span>
          </div>
        </div>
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
          readOnly={success}
          disabled={isDisabled}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={ariaLabel}
          aria-invalid={error || undefined}
          aria-describedby={describedBy}
          className="absolute inset-0 z-10 size-full cursor-text appearance-none border-0 bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed"
        />
      </div>
      <span className="sr-only" aria-live="polite">
        {success ? successLabel : null}
      </span>
      {error && errorMessage != null ? (
        <p
          id={descId}
          className="flex items-start gap-1.5 text-[13px] leading-5 text-destructive"
          style={{ maxWidth: geo.width }}
        >
          <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
          <span className="text-left text-balance">{errorMessage}</span>
        </p>
      ) : description != null ? (
        <p id={descId} className="text-[13px] leading-5 text-muted-foreground" style={{ maxWidth: geo.width }}>
          {description}
        </p>
      ) : null}
    </div>
  );
}

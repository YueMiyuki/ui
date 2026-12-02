"use client";

import { CircleAlert } from "lucide-react";
import { AnimatePresence, motion, type Transition, useReducedMotion } from "motion/react";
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
import { createRng, type Rng } from "@/components/miyuki-ui/lib/prng";
import { cn } from "@/lib/utils";

export type HandwrittenOTPStatus = "idle" | "success" | "error";

export interface HandwrittenOTPProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  groups?: number[];
  status?: HandwrittenOTPStatus;
  successLabel?: ReactNode;
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  isDisabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
}

type Pt = [number, number, number?];

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const SLOT_W = 30;
const SLOT_H = 46;
const GAP = 10;
const SEP_W = 10;
const DIGIT_CY = 23.5;
const BASE_Y = 43.75;
const INK = 2.2;
const SLANT = 0.1;
const HIDDEN = 1.02;
const TILT = 40;
const NS = "http://www.w3.org/2000/svg";

const GLYPHS = [
  [
    "11 1.9, 7.2 3, 4.4 7, 3 13.2, 3.6 19.6, 6.2 24.6, 10.2 26.5, 14 25, 16.4 20.4, 17.1 14, 16.3 7.8, 14 3.6, 11.4 1.9, 8.6 2.6",
  ],
  ["6 7.8, 9.2 5.2, 12.4 1.8!, 12 14, 11.6 26.4"],
  ["3.6 7.6, 5.2 3.6, 9.4 1.7, 14 2.6, 16.4 6.4, 15.8 10.8, 12.4 15.4, 7.8 20.4, 3.2 26!, 10 25.5, 17.2 25.9"],
  [
    "3.4 5.4, 6.8 2.2, 11.4 1.7, 15 3.6, 15.6 7.6, 12.6 11, 8.2 12.4!, 13.2 13.6, 16.6 17.4, 16.6 22, 13.4 25.6, 8.4 26.5, 3.2 24",
  ],
  ["10.4 1.8, 6.6 9.6, 2.6 17.4!, 10 17.4, 18 17", "14.4 2.6, 14.1 14, 13.6 26.4"],
  [
    "4.8 2.4, 4.1 12.6!, 8.2 10.6, 13 10.8, 16.6 14.6, 16.8 20.6, 13.6 25.4, 8.6 26.6, 3.4 24.2",
    "4.8 2.4, 10.6 2.2, 16.6 1.8",
  ],
  ["15.4 2.4, 10.6 4.2, 6.2 9, 3.6 15.4, 4 21.6, 7.6 26, 12.6 26.2, 16.2 22.6, 16.4 17.6, 13 14, 8.2 14.2, 4.4 17.6"],
  ["3.2 2.8, 10.2 2.4, 17 2.2!, 13.6 9, 10.8 16.6, 9.2 26.4"],
  [
    "15.2 5.6, 13.4 2.4, 9.6 1.6, 5.6 3.2, 4.8 7.4, 7.8 11.2, 12.6 14.6, 16.2 19.2, 15.2 24.6, 10.2 26.6, 5.2 25, 3.8 20.2, 6.8 15.6, 12 11.6, 15 7.8, 14.8 4.4",
  ],
  ["16 9.6, 15.8 5, 12.6 2, 7.6 2, 4.2 5.4, 4 10.4, 7.2 13.8, 12.2 13.6, 16 10!, 16 16, 15.2 21.4, 14 26.4"],
];

const DIGITS: Pt[][][] = GLYPHS.map((strokes) =>
  strokes.map((stroke) =>
    stroke.split(", ").map((pair): Pt => {
      const [x, y] = pair.split(" ");
      return [Number.parseFloat(x), Number.parseFloat(y), y.endsWith("!") ? 1 : 0];
    }),
  ),
);

const PEN =
  "M0 0C1.1-2.6 4.5-8.2 4.6-12.6L4.1-20Q4-22 2.2-22H-2.2Q-4-22-4.1-20L-4.6-12.6C-4.5-8.2-1.1-2.6 0 0ZM0-1.7L.38-2.7V-10.8A1.25 1.25 0 1 0-.38-10.8V-2.7Z";

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

function clock() {
  const t = document.timeline?.currentTime;
  return typeof t === "number" ? t : performance.now();
}

function smooth(pts: Pt[]) {
  const runs: Pt[][] = [];
  let run: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    if (pts[i][2] && i < pts.length - 1) {
      runs.push(run);
      run = [pts[i]];
    }
  }
  runs.push(run);
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (const r of runs) {
    const n = r.length;
    if (n === 2) {
      d += `L${r2(r[1][0])} ${r2(r[1][1])}`;
      continue;
    }
    const tan: [number, number][] = r.map((_, i) => {
      const a = r[Math.max(0, i - 1)];
      const b = r[Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const end = (p: Pt, q: Pt, t: [number, number]): [number, number] => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const x = (2 * (q[0] - p[0])) / l - t[0];
      const y = (2 * (q[1] - p[1])) / l - t[1];
      const m = Math.hypot(x, y) || 1;
      return [x / m, y / m];
    };
    tan[0] = end(r[0], r[1], tan[1]);
    const last = end(r[n - 1], r[n - 2], [-tan[n - 2][0], -tan[n - 2][1]]);
    tan[n - 1] = [-last[0], -last[1]];
    for (let i = 0; i < n - 1; i++) {
      const p = r[i];
      const q = r[i + 1];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3;
      d += `C${r2(p[0] + tan[i][0] * l)} ${r2(p[1] + tan[i][1] * l)} ${r2(q[0] - tan[i + 1][0] * l)} ${r2(q[1] - tan[i + 1][1] * l)} ${r2(q[0])} ${r2(q[1])}`;
    }
  }
  return d;
}

function noise(rng: Rng, knots: number) {
  const v = Array.from({ length: knots + 1 }, () => rng.range(-1, 1));
  return (s: number) => {
    const f = clamp(s, 0, 1) * knots;
    const i = Math.min(knots - 1, Math.floor(f));
    const t = f - i;
    return v[i] + (v[i + 1] - v[i]) * t * t * (3 - 2 * t);
  };
}

interface Geo {
  xs: number[];
  seps: number[];
  width: number;
}

function layout(length: number, groups?: number[]): Geo {
  const breaks = new Set<number>();
  if (groups && groups.length > 1) {
    let at = 0;
    for (const g of groups.slice(0, -1)) {
      at += g;
      if (at > 0 && at < length) breaks.add(at - 1);
    }
  }
  const xs: number[] = [];
  const seps: number[] = [];
  let x = 0;
  for (let i = 0; i < length; i++) {
    xs.push(x);
    x += SLOT_W;
    if (i === length - 1) break;
    if (breaks.has(i)) {
      seps.push(x + GAP + SEP_W / 2);
      x += GAP * 2 + SEP_W;
    } else x += GAP;
  }
  return { xs, seps, width: x };
}

function digitPaths(slot: number, digit: string, x0: number) {
  const rng = createRng(`handwritten-otp:${slot}:${digit}`);
  const rot = (rng.range(-4, 4) * Math.PI) / 180;
  const cx = x0 + SLOT_W / 2 + rng.range(-1.5, 1.5);
  const cy = DIGIT_CY + rng.range(-1.5, 1.5);
  const s = rng.range(0.96, 1.04) * 1.07;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (DIGITS[Number(digit)] ?? DIGITS[0]).map((stroke) =>
    smooth(
      stroke.map(([x, y, c]) => {
        const ny = y + rng.range(-0.6, 0.6);
        const sx = x + rng.range(-0.6, 0.6) + (14 - ny) * SLANT - 10;
        const sy = ny - 14;
        return [cx + (sx * cos - sy * sin) * s, cy + (sx * sin + sy * cos) * s, c];
      }),
    ),
  );
}

function rulePath(x1: number, x2: number, y: number, seed: string) {
  const rng = createRng(seed);
  const j = () => rng.range(-0.55, 0.55);
  const w = x2 - x1;
  return `M${r2(x1)} ${r2(y + j())}C${r2(x1 + w / 3)} ${r2(y + j() * 1.4)} ${r2(x1 + (2 * w) / 3)} ${r2(y + j() * 1.4)} ${r2(x2)} ${r2(y + j())}`;
}

function loopPath(width: number, seed: string) {
  const rng = createRng(`handwritten-otp:loop:${seed}`);
  const wob = noise(rng, 5);
  const cx = width / 2;
  const cy = SLOT_H / 2;
  const a = width / 2 + 14;
  const b = SLOT_H / 2 + 10;
  const start = -0.32 + rng.range(-0.08, 0.08);
  const turns = 1.15;
  const pts: Pt[] = [];
  const n = 84;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const t = start - s * turns * Math.PI * 2;
    const c = Math.cos(t);
    const si = Math.sin(t);
    const ex = Math.sign(c) * Math.abs(c) ** (2 / 3.2);
    const ey = Math.sign(si) * Math.abs(si) ** (2 / 3.2);
    const d = wob(s) * 1.6 - 1.4 + s * 3.2;
    pts.push([cx + (a + d) * ex, cy + (b + d * 0.75) * ey]);
  }
  return smooth(pts);
}

function tickPath(width: number, seed: string) {
  const rng = createRng(`handwritten-otp:tick:${seed}`);
  const j = (n: number) => rng.range(-n, n);
  const r = width + 14;
  const cy = SLOT_H / 2;
  const p0: Pt = [r - 11 + j(0.8), cy - 2 + j(0.8)];
  const p1: Pt = [r - 2.5 + j(0.5), cy + 10 + j(0.5), 1];
  const p2: Pt = [r + 17 + j(0.8), cy - 21 + j(1)];
  const m0: Pt = [(p0[0] + p1[0]) / 2 - 0.6, (p0[1] + p1[1]) / 2 + 0.5];
  const m1: Pt = [p1[0] + (p2[0] - p1[0]) * 0.5 + 1.4, p1[1] + (p2[1] - p1[1]) * 0.5 + 0.9];
  return smooth([p0, m0, p1, m1, p2]);
}

function scribblePath(width: number, seed: string) {
  const rng = createRng(`handwritten-otp:scribble:${seed}`);
  const zags = rng.int(5, 7);
  const x0 = -6;
  const step = (width + 12) / zags;
  let up = rng() < 0.5;
  const pts: Pt[] = [];
  for (let i = 0; i <= zags; i++) {
    const x = x0 + step * i + (i > 0 && i < zags ? rng.range(-0.14, 0.14) * step : 0);
    const y = DIGIT_CY + (up ? -1 : 1) * rng.range(6, 9.5);
    up = !up;
    const prev = pts[pts.length - 1];
    if (prev) pts.push([(prev[0] + x) / 2 + rng.range(-0.8, 0.8), (prev[1] + y) / 2 + rng.range(-0.7, 0.7)]);
    pts.push([x, y, 1]);
  }
  return smooth(pts);
}

function sanitize(raw: string, length: number) {
  return Array.from(raw.normalize("NFKC").replace(/\D/g, "")).slice(0, length).join("");
}

type Kind = "digit" | "loop" | "tick" | "scribble";

interface Ink {
  id: number;
  kind: Kind;
  slot: number;
  digit: string;
  g: SVGGElement;
  paths: SVGPathElement[];
  lens: number[];
  from: number[];
  to: number[];
  anims: (Animation | null)[];
  fade: Animation | null;
  drawing: boolean;
  start: number;
  token: number;
}

interface Scene {
  value: string;
  status: HandwrittenOTPStatus;
  focused: boolean;
  active: number;
  reduce: boolean;
  disabled: boolean;
  geo: Geo;
}

interface RunOptions {
  delay?: number;
  gap?: number;
  easing?: string;
  then?: () => void;
}

interface Act {
  kind: "lift" | "tut";
  start: number;
  end: number;
  x: number;
  y: number;
}

interface Aim {
  x: number;
  y: number;
  key: string;
  bob?: boolean;
  alpha?: number;
  rot?: number;
}

const offset = (f: number) => Math.round(HIDDEN * (1 - f) * 10000) / 10000;

function createEngine(root: HTMLElement, digitLayer: SVGGElement, finaleLayer: SVGGElement, pen: SVGGElement) {
  let ids = 0;
  let scene: Scene | null = null;
  let slots: (Ink | null)[] = [];
  const leaving = new Set<Ink>();
  let loop: Ink | null = null;
  let tick: Ink | null = null;
  let scribble: Ink | null = null;
  let chain = 0;
  let act: Act | null = null;
  let raf = 0;
  let inView = true;
  let written = "";
  const p = { x: 0, y: 0, a: 0, rot: 0, key: "", fx: 0, fy: 0, ft: 0, fd: 0, arc: 0, since: 0, last: 0 };

  function make(kind: Kind, ds: string[], color: string, slot = -1, digit = ""): Ink {
    const g = document.createElementNS(NS, "g");
    if (color) g.style.color = color;
    if (scene?.reduce) g.style.opacity = "0";
    const paths = ds.map((d) => {
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("pathLength", "1");
      path.setAttribute("stroke-dasharray", "1 2");
      path.style.strokeDashoffset = String(HIDDEN);
      g.appendChild(path);
      return path;
    });
    (kind === "digit" ? digitLayer : finaleLayer).appendChild(g);
    const lens = paths.map((path) => {
      try {
        return path.getTotalLength() || 1;
      } catch {
        return 1;
      }
    });
    return {
      id: ++ids,
      kind,
      slot,
      digit,
      g,
      paths,
      lens,
      from: paths.map(() => 0),
      to: paths.map(() => 0),
      anims: paths.map(() => null),
      fade: null,
      drawing: false,
      start: 0,
      token: 0,
    };
  }

  function frac(ink: Ink, k: number) {
    const anim = ink.anims[k];
    if (!anim) return ink.from[k];
    const t = anim.effect?.getComputedTiming().progress;
    const q = t == null ? (anim.playState === "finished" ? 1 : 0) : t;
    return ink.from[k] + (ink.to[k] - ink.from[k]) * q;
  }

  function put(ink: Ink, k: number, f: number) {
    ink.paths[k].style.strokeDashoffset = String(offset(f));
    ink.from[k] = f;
    ink.to[k] = f;
  }

  function settle(ink: Ink, f: number) {
    ink.token++;
    ink.drawing = false;
    for (const anim of ink.anims) anim?.cancel();
    ink.anims = ink.paths.map(() => null);
    ink.fade?.cancel();
    ink.fade = null;
    ink.g.style.opacity = "";
    ink.paths.forEach((_, k) => {
      put(ink, k, f);
    });
  }

  function drop(ink: Ink) {
    ink.token++;
    for (const anim of ink.anims) anim?.cancel();
    ink.fade?.cancel();
    ink.g.remove();
    leaving.delete(ink);
  }

  function reuse(kind: Kind, slot = -1, digit = "") {
    for (const ink of leaving) {
      if (ink.kind === kind && ink.slot === slot && ink.digit === digit) {
        leaving.delete(ink);
        return ink;
      }
    }
    return null;
  }

  function run(ink: Ink, target: 0 | 1, full: number, options: RunOptions = {}) {
    const token = ++ink.token;
    const delay = options.delay ?? 0;
    const done = () => {
      if (ink.token !== token) return;
      ink.drawing = false;
      options.then?.();
    };
    const cur = ink.paths.map((_, k) => frac(ink, k));
    ink.paths.forEach((_, k) => {
      put(ink, k, cur[k]);
    });
    for (const anim of ink.anims) anim?.cancel();
    ink.anims = ink.paths.map(() => null);
    ink.start = clock() + delay;

    if (scene?.reduce) {
      ink.drawing = false;
      ink.paths.forEach((_, k) => {
        put(ink, k, 1);
      });
      const from = Number(getComputedStyle(ink.g).opacity);
      ink.fade?.cancel();
      ink.g.style.opacity = String(target);
      if (Math.abs(from - target) < 0.01) {
        ink.fade = null;
        done();
        return;
      }
      const fade = ink.g.animate([{ opacity: from }, { opacity: target }], {
        duration: 180 * Math.abs(target - from),
        delay,
        easing: "ease-out",
        fill: "backwards",
      });
      ink.fade = fade;
      fade.finished.then(done, () => {});
      return;
    }

    ink.fade?.cancel();
    ink.fade = null;
    ink.g.style.opacity = "";
    const order = ink.paths.map((_, k) => k);
    if (target === 0) order.reverse();
    const amount = order.map((k) => Math.abs(target - cur[k]) * ink.lens[k]);
    const moving = amount.reduce((sum, v) => sum + v, 0);
    const total = ink.lens.reduce((sum, v) => sum + v, 0);
    const count = amount.filter((v) => v > 0.05).length;
    if (moving < 0.05) {
      ink.drawing = false;
      done();
      return;
    }
    ink.drawing = target === 1;
    const gap = target === 1 ? (options.gap ?? 0) : 0;
    const time = Math.max(40, full * (moving / total) - gap * (count - 1));
    let at = delay;
    let last: Animation | null = null;
    order.forEach((k, j) => {
      if (amount[j] <= 0.05) return;
      const d = time * (amount[j] / moving);
      const anim = ink.paths[k].animate([{ strokeDashoffset: offset(cur[k]) }, { strokeDashoffset: offset(target) }], {
        duration: d,
        delay: at,
        easing: options.easing ?? "cubic-bezier(0.4, 0.05, 0.3, 1)",
        fill: "both",
      });
      ink.anims[k] = anim;
      ink.from[k] = cur[k];
      ink.to[k] = target;
      at += d + gap;
      last = anim;
    });
    (last as Animation | null)?.finished.then(
      () => {
        if (ink.token !== token) return;
        ink.anims.forEach((anim, k) => {
          if (!anim) return;
          put(ink, k, ink.to[k]);
          anim.cancel();
        });
        ink.anims = ink.paths.map(() => null);
        done();
      },
      () => {},
    );
  }

  function tip(ink: Ink) {
    let k = ink.paths.length - 1;
    for (let i = 0; i < ink.paths.length; i++) {
      if (frac(ink, i) < 0.999) {
        k = i;
        break;
      }
    }
    const e = Math.max(0, HIDDEN * frac(ink, k) - (HIDDEN - 1));
    const pt = ink.paths[k].getPointAtLength(e * ink.lens[k]);
    return { x: pt.x, y: pt.y, key: `${ink.id}:${k}` };
  }

  function inks() {
    const list: Ink[] = [];
    for (const ink of slots) if (ink) list.push(ink);
    for (const ink of [loop, tick, scribble]) if (ink) list.push(ink);
    return list;
  }

  function aim(now: number): Aim | null {
    if (!scene || scene.reduce || scene.disabled) return null;
    let best: Ink | null = null;
    for (const ink of inks()) {
      if (ink.drawing && ink.start <= now + 80 && (!best || ink.start > best.start)) best = ink;
    }
    if (best) return tip(best);
    if (act) {
      const t = clamp((now - act.start) / (act.end - act.start));
      if (t < 1) {
        if (act.kind === "lift") {
          const e = easeOut(t);
          return { x: act.x + 14 * e, y: act.y - 14 * e, key: "lift", alpha: 1 - t };
        }
        return { x: act.x + 2, y: act.y - 5, key: "tut", rot: 12 * Math.sin(t * Math.PI * 4) };
      }
      act = null;
    }
    if (scene.focused && scene.status !== "success" && scene.active >= 0) {
      const full = scene.value.length > scene.active;
      const x = scene.geo.xs[scene.active] + (full ? SLOT_W + 3 : SLOT_W / 2 + 2);
      return { x, y: full ? 15 : 12, key: `hover:${scene.active}:${full}`, bob: true };
    }
    return null;
  }

  function frame() {
    raf = 0;
    const now = clock();
    const dt = clamp(now - (p.last || now), 0, 50);
    p.last = now;
    const target = aim(now);
    if (target) {
      if (target.key !== p.key) {
        if (p.a < 0.02) {
          p.x = target.x;
          p.y = target.y;
          p.fd = 0;
        } else {
          const dist = Math.hypot(target.x - p.x, target.y - p.y);
          p.fx = p.x;
          p.fy = p.y;
          p.ft = now;
          p.fd = clamp(dist * 2.4, 60, 260);
          p.arc = Math.min(9, dist * 0.14);
        }
        p.key = target.key;
        p.since = now;
      }
      let x = target.x;
      let y = target.y;
      if (target.bob) y -= 1 - Math.cos(((now - p.since) / 1600) * Math.PI * 2);
      if (p.fd > 0) {
        const t = clamp((now - p.ft) / p.fd);
        if (t < 1) {
          const e = easeInOut(t);
          x = p.fx + (x - p.fx) * e;
          y = p.fy + (y - p.fy) * e - p.arc * Math.sin(Math.PI * t);
        } else p.fd = 0;
      }
      p.x = x;
      p.y = y;
      p.rot = target.rot ?? 0;
      p.a = target.alpha ?? clamp(p.a + dt / 120);
    } else {
      p.a = clamp(p.a - dt / 150);
      p.key = "";
    }
    const next = `${r2(p.a)}|translate(${r2(p.x)} ${r2(p.y)}) rotate(${TILT}) rotate(${r2(p.rot)} 0 -17)`;
    if (next !== written) {
      written = next;
      const bar = next.indexOf("|");
      pen.style.opacity = next.slice(0, bar);
      pen.setAttribute("transform", next.slice(bar + 1));
    }
    if (target || p.a > 0 || inks().some((ink) => ink.drawing)) kick();
  }

  function kick() {
    if (raf || !inView || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function halt() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    p.last = 0;
  }

  function rebuild() {
    if (!scene) return;
    chain++;
    act = null;
    for (const ink of [...inks(), ...leaving]) drop(ink);
    leaving.clear();
    loop = null;
    tick = null;
    scribble = null;
    const { value, status, geo } = scene;
    slots = geo.xs.map((x, i) => {
      const ch = value[i];
      if (!ch) return null;
      const ink = make("digit", digitPaths(i, ch, x), "", i, ch);
      settle(ink, 1);
      return ink;
    });
    if (status === "success") {
      loop = make("loop", [loopPath(geo.width, value)], "var(--success)");
      tick = make("tick", [tickPath(geo.width, value)], "var(--success)");
      settle(loop, 1);
      settle(tick, 1);
    }
    if (status === "error") {
      scribble = make("scribble", [scribblePath(geo.width, value)], "var(--destructive)");
      settle(scribble, 1);
    }
  }

  function digits(before: string, after: string, geo: Geo) {
    const stagger = scene?.reduce ? 0 : 1;
    const out: number[] = [];
    const add: number[] = [];
    for (let i = 0; i < geo.xs.length; i++) {
      if (slots[i]?.digit === after[i]) continue;
      if (slots[i]) out.push(i);
      if (after[i]) add.push(i);
    }
    if (before === after && out.length === 0 && add.length === 0) return;
    out
      .sort((a, b) => b - a)
      .forEach((i, j) => {
        const ink = slots[i];
        if (!ink) return;
        slots[i] = null;
        leaving.add(ink);
        run(ink, 0, 140, { delay: add.includes(i) ? 0 : Math.min(j, 5) * 30 * stagger, then: () => drop(ink) });
      });
    add.forEach((i, j) => {
      const ch = after[i];
      const back = reuse("digit", i, ch);
      const ink = back ?? make("digit", digitPaths(i, ch, geo.xs[i]), "", i, ch);
      slots[i] = ink;
      run(ink, 1, 240, { delay: (j * 90 + (!back && out.includes(i) ? 60 : 0)) * stagger, gap: 30 });
    });
  }

  function finale(c: number, geo: Geo, value: string) {
    const l = reuse("loop") ?? make("loop", [loopPath(geo.width, value)], "var(--success)");
    const t = reuse("tick") ?? make("tick", [tickPath(geo.width, value)], "var(--success)");
    loop = l;
    tick = t;
    if (scene?.reduce) {
      run(l, 1, 200);
      run(t, 1, 200);
      return;
    }
    run(t, 0, 90);
    run(l, 1, 650, {
      easing: "cubic-bezier(0.42, 0, 0.3, 1)",
      then: () => {
        if (c !== chain) return;
        run(t, 1, 260, {
          delay: 50,
          easing: "cubic-bezier(0.3, 0, 0.25, 1)",
          then: () => {
            if (c !== chain) return;
            const now = clock();
            act = { kind: "lift", start: now, end: now + 200, x: p.x, y: p.y };
            kick();
          },
        });
      },
    });
  }

  function unfinale() {
    const l = loop;
    const t = tick;
    loop = null;
    tick = null;
    if (!l || !t) return;
    leaving.add(l);
    leaving.add(t);
    if (scene?.reduce) {
      run(t, 0, 180, { then: () => drop(t) });
      run(l, 0, 180, { then: () => drop(l) });
      return;
    }
    const share = frac(t, 0) > 0.01 ? 90 : 0;
    run(t, 0, share || 1, {
      then: () => {
        drop(t);
        run(l, 0, 250 - share, { then: () => drop(l) });
      },
    });
  }

  function strike(c: number, geo: Geo, value: string) {
    const s = reuse("scribble") ?? make("scribble", [scribblePath(geo.width, value)], "var(--destructive)");
    scribble = s;
    run(s, 1, 300, {
      easing: "cubic-bezier(0.35, 0, 0.3, 1)",
      then: () => {
        if (c !== chain || scene?.reduce) return;
        const now = clock();
        act = { kind: "tut", start: now, end: now + 480, x: p.x, y: p.y };
        kick();
      },
    });
  }

  function sync(next: Scene) {
    const prev = scene;
    scene = next;
    if (!prev || prev.geo !== next.geo) {
      rebuild();
      kick();
      return;
    }
    digits(prev.value, next.value, next.geo);
    if (prev.status !== next.status) {
      const c = ++chain;
      act = null;
      if (prev.status === "error" && scribble) {
        const s = scribble;
        scribble = null;
        leaving.add(s);
        run(s, 0, 160, { then: () => drop(s) });
      }
      if (prev.status === "success") unfinale();
      if (next.status === "success") finale(c, next.geo, next.value);
      if (next.status === "error") strike(c, next.geo, next.value);
    }
    kick();
  }

  const io = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? true;
    if (inView) kick();
    else halt();
  });
  io.observe(root);
  const onVisibility = () => {
    if (document.hidden) halt();
    else kick();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    sync,
    destroy() {
      halt();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      for (const ink of [...inks(), ...leaving]) drop(ink);
      slots = [];
      loop = null;
      tick = null;
      scribble = null;
      scene = null;
    },
  };
}

type Engine = ReturnType<typeof createEngine>;

function staticInk(value: string, status: HandwrittenOTPStatus, geo: Geo) {
  const out: { d: string; color?: string }[] = [];
  Array.from(value).forEach((ch, i) => {
    if (i < geo.xs.length) for (const d of digitPaths(i, ch, geo.xs[i])) out.push({ d });
  });
  if (status === "success") {
    out.push({ d: loopPath(geo.width, value), color: "var(--success)" });
    out.push({ d: tickPath(geo.width, value), color: "var(--success)" });
  }
  if (status === "error") out.push({ d: scribblePath(geo.width, value), color: "var(--destructive)" });
  return out;
}

export function HandwrittenOTP({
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
}: HandwrittenOTPProps) {
  const reduce = useReducedMotion() === true;
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const descId = `${autoId}-desc`;

  const [inner, setInner] = useState(() => sanitize(defaultValue, length));
  const value = valueProp !== undefined ? sanitize(valueProp, length) : inner;
  const [focused, setFocused] = useState(false);
  const [allSelected, setAllSelected] = useState(false);
  const [mounted, setMounted] = useState(false);

  const groupKey = groups?.join(",") ?? "";
  const geo = useMemo(() => layout(length, groupKey ? groupKey.split(",").map(Number) : undefined), [length, groupKey]);
  const rules = useMemo(
    () => ({
      base: geo.xs.map((x, i) => rulePath(x + 1, x + SLOT_W - 1, BASE_Y, `handwritten-otp:rule:${i}`)),
      seps: geo.seps.map((x, i) => rulePath(x - 4.5, x + 4.5, DIGIT_CY, `handwritten-otp:sep:${i}`)),
    }),
    [geo],
  );
  const [first] = useState(() => ({ value, status }));

  const rootRef = useRef<HTMLDivElement>(null);
  const ownInput = useRef<HTMLInputElement | null>(null);
  const digitLayer = useRef<SVGGElement>(null);
  const finaleLayer = useRef<SVGGElement>(null);
  const penRef = useRef<SVGGElement>(null);
  const engine = useRef<Engine | null>(null);

  const chars = Array.from(value);
  const active = focused && status !== "success" && !isDisabled ? Math.min(chars.length, length - 1) : -1;

  useLayoutEffect(() => {
    const root = rootRef.current;
    const d = digitLayer.current;
    const f = finaleLayer.current;
    const pen = penRef.current;
    if (!root || !d || !f || !pen) return;
    const e = createEngine(root, d, f, pen);
    engine.current = e;
    setMounted(true);
    return () => {
      e.destroy();
      engine.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    engine.current?.sync({ value, status, focused, active, reduce, disabled: isDisabled, geo });
  }, [value, status, focused, active, reduce, isDisabled, geo, mounted]);

  const prevStatus = useRef(status);
  useEffect(() => {
    const input = ownInput.current;
    if (status === "error" && prevStatus.current !== "error" && input && document.activeElement === input) {
      input.select();
    }
    prevStatus.current = status;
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

  const showSelection = allSelected && chars.length > 0 && status === "idle";
  const selectionEnd = chars.length > 0 ? geo.xs[Math.min(chars.length, length) - 1] + SLOT_W : 0;
  const showError = status === "error" && errorMessage != null;
  const describedBy = showError || description != null ? descId : undefined;
  const fade: Transition = { duration: 0.18 };

  return (
    <div
      {...props}
      ref={rootRef}
      className={cn("inline-flex flex-col items-center gap-1.5", isDisabled && "opacity-50", className)}
    >
      {label != null && (
        <label htmlFor={inputId} className="w-fit text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      <div className="px-9 py-3.5">
        <div className="relative" style={{ width: geo.width, height: SLOT_H }}>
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
            readOnly={status === "success"}
            autoFocus={autoFocus}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label={ariaLabel}
            aria-invalid={status === "error" || undefined}
            aria-describedby={describedBy}
            className="absolute inset-0 z-10 size-full cursor-text appearance-none border-0 bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed"
          />
          <svg
            aria-hidden="true"
            width={geo.width}
            height={SLOT_H}
            viewBox={`0 0 ${geo.width} ${SLOT_H}`}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            <rect
              x={-4}
              y={3}
              width={Math.max(0, selectionEnd + 8)}
              height={41}
              rx={7}
              className={cn(
                "fill-brand-soft transition-opacity duration-150 ease-settle",
                showSelection ? "opacity-100" : "opacity-0",
              )}
            />
            {rules.base.map((d, i) => (
              <path
                key={i}
                d={d}
                strokeWidth={1.75}
                className={cn(
                  "transition-[stroke] duration-150 ease-settle",
                  i === active ? "stroke-brand" : "stroke-border-strong",
                )}
              />
            ))}
            {rules.seps.map((d, i) => (
              <path key={`sep-${i}`} d={d} strokeWidth={1.75} className="stroke-border-strong" />
            ))}
            {!mounted && (
              <g stroke="currentColor" strokeWidth={INK} className="text-foreground">
                {staticInk(first.value, first.status, geo).map((ink, i) => (
                  <path key={i} d={ink.d} style={ink.color ? { color: ink.color } : undefined} />
                ))}
              </g>
            )}
            <g ref={digitLayer} stroke="currentColor" strokeWidth={INK} className="text-foreground" />
            <g ref={finaleLayer} stroke="currentColor" strokeWidth={INK} />
            <g ref={penRef} opacity={0} className="text-foreground">
              <path d={PEN} fill="currentColor" fillRule="evenodd" />
            </g>
          </svg>
        </div>
      </div>
      <div className="grid min-h-5 justify-items-center text-center">
        <div id={descId} className="[grid-area:1/1]">
          <AnimatePresence initial={false}>
            {showError ? (
              <motion.p
                key="error"
                className="flex items-start gap-1.5 text-[13px] leading-5 text-destructive"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={reduce ? fade : SETTLE}
              >
                <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </motion.p>
            ) : description != null && status !== "success" ? (
              <motion.p
                key="description"
                className="text-[13px] leading-5 text-muted-foreground"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={fade}
              >
                {description}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>
        <div aria-live="polite" className="[grid-area:1/1]">
          <AnimatePresence initial={false}>
            {status === "success" && (
              <motion.p
                key="success"
                className="text-sm leading-5 font-medium text-success-strong"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={reduce ? { ...fade, delay: 0.1 } : { ...SETTLE, delay: 1 }}
              >
                {successLabel}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

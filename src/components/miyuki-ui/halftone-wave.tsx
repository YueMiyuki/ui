"use client";

import { useReducedMotion } from "motion/react";
import { type ComponentProps, type Key, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Rgba, toRgba } from "@/components/miyuki-ui/lib/color";
import { cn } from "@/lib/utils";

export type HalftoneWaveOrigin = "press" | { x: number; y: number };

export interface HalftoneWaveProps extends Omit<ComponentProps<"div">, "children"> {
  swapKey: Key;
  children: ReactNode;
  origin?: HalftoneWaveOrigin;
  colors?: string[];
  duration?: number;
  pitch?: number;
  onDone?: () => void;
}

const DEFAULT_COLORS = ["var(--brand)", "var(--chart-2)", "var(--chart-3)"];
const LEAD = 16;
const TAIL = 60;
const AHEAD = 7;
const BEHIND = 26;
const OLD_BAND = 26;
const NEW_BAND = 44;
const BUCKETS = 32;
const GLOW = 2.2;
const STIFFNESS = 420;
const DAMPING = 34;
const FADE = 150;
const BLEED = 16;

const keyOf = (key: Key) => `${typeof key}:${String(key)}`;
const ease = (t: number) => 1 - (1 - t) ** 2.4;
const mix = (a: Rgba, b: Rgba, t: number): Rgba => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
  a[3] + (b[3] - a[3]) * t,
];
const rgba = ([r, g, b, a]: Rgba, alpha: number) =>
  `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${(a * alpha).toFixed(3)})`;

function ramp(stops: Rgba[], t: number): Rgba {
  if (stops.length === 1) return stops[0];
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}

function isNight(el: Element) {
  const [r, g, b] = toRgba("var(--background)", el);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
}

function release(el: HTMLElement) {
  for (const name of [
    "mask-image",
    "mask-size",
    "mask-repeat",
    "mask-position",
    "mask-composite",
    "padding-block",
    "margin-block",
    "top",
  ]) {
    el.style.removeProperty(name);
  }
}

function hang(el: HTMLElement, out: boolean) {
  el.style.setProperty("padding-block", `${BLEED}px`);
  el.style.setProperty("margin-block", out ? "0px" : `${-BLEED}px`);
  if (out) el.style.setProperty("top", `${-BLEED}px`);
  else el.style.removeProperty("top");
}

export function HalftoneWave({
  swapKey,
  children,
  origin = "press",
  colors = DEFAULT_COLORS,
  duration = 900,
  pitch = 6,
  onDone,
  className,
  ...props
}: HalftoneWaveProps) {
  const reduce = useReducedMotion() ?? false;
  const [shownKey, setShownKey] = useState<Key>(swapKey);
  const [outgoing, setOutgoing] = useState<ReactNode>(children);
  const [leaving, setLeaving] = useState<{ key: Key; node: ReactNode } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const oldRef = useRef<HTMLDivElement>(null);
  const newRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const atlasRef = useRef<HTMLCanvasElement | null>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const focused = useRef<Element | null>(null);
  const height = useRef(0);
  const running = useRef(false);
  const latest = useRef({ origin, colors, duration, pitch, onDone });

  if (swapKey !== shownKey) {
    setLeaving({ key: shownKey, node: outgoing });
    setShownKey(swapKey);
    setOutgoing(children);
  } else if (outgoing !== children) setOutgoing(children);

  useLayoutEffect(() => {
    latest.current = { origin, colors, duration, pitch, onDone };
  });

  useEffect(() => {
    const root = stageRef.current?.parentElement;
    if (!root) return;
    const local = (x: number, y: number) => {
      const box = root.getBoundingClientRect();
      const sx = box.width ? root.offsetWidth / box.width : 1;
      const sy = box.height ? root.offsetHeight / box.height : 1;
      return { x: (x - box.left) * sx, y: (y - box.top) * sy };
    };
    const onPointer = (event: PointerEvent) => {
      press.current = local(event.clientX, event.clientY);
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const box = target.getBoundingClientRect();
      press.current = local(box.left + box.width / 2, box.top + box.height / 2);
    };
    const onFocus = (event: FocusEvent) => {
      focused.current = event.target instanceof Element ? event.target : null;
    };
    root.addEventListener("pointerdown", onPointer, true);
    root.addEventListener("keydown", onKey, true);
    root.addEventListener("focusin", onFocus);
    return () => {
      root.removeEventListener("pointerdown", onPointer, true);
      root.removeEventListener("keydown", onKey, true);
      root.removeEventListener("focusin", onFocus);
    };
  }, []);

  useLayoutEffect(() => {
    if (!leaving) return;
    const stage = stageRef.current;
    const root = stage?.parentElement;
    const oldEl = oldRef.current;
    const newEl = newRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!stage || !root || !oldEl || !newEl || !canvas || !ctx) return;

    const opts = latest.current;
    const active = document.activeElement;
    const lost = !active || active === document.body || oldEl.contains(active);
    if (lost && focused.current && oldEl.contains(focused.current)) {
      newEl.tabIndex = -1;
      newEl.focus({ preventScroll: true });
      newEl.addEventListener("blur", () => newEl.removeAttribute("tabindex"), { once: true });
    }

    let raf = 0;
    let live = true;
    const finish = () => {
      live = false;
      running.current = false;
      release(oldEl);
      release(newEl);
      stage.style.removeProperty("height");
      stage.style.removeProperty("clip-path");
      setLeaving(null);
      latest.current.onDone?.();
    };

    const top = stage.offsetTop;
    const left = stage.offsetLeft;
    const bottom = root.clientHeight - top - stage.offsetHeight;
    const right = root.clientWidth - left - stage.offsetWidth;
    stage.style.clipPath = `inset(${-Math.max(top, BLEED)}px ${-right}px ${-Math.max(bottom, BLEED)}px ${-left}px)`;

    const masks = typeof CSS !== "undefined" && CSS.supports("mask-composite", "intersect");
    if (reduce || !masks) {
      running.current = false;
      release(oldEl);
      release(newEl);
      stage.style.removeProperty("height");
      const out = oldEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, fill: "forwards" });
      newEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE });
      out.onfinish = () => {
        if (live) finish();
      };
      return () => {
        live = false;
        out.onfinish = null;
      };
    }

    release(oldEl);
    release(newEl);
    hang(oldEl, true);
    hang(newEl, false);
    const box = root.getBoundingClientRect().width;
    const scale = Math.abs(box - root.offsetWidth) < 1 || box === 0 ? 1 : root.offsetWidth / box;
    const tallOf = (el: HTMLElement) => el.getBoundingClientRect().height * scale - 2 * BLEED;
    const from = running.current ? height.current : tallOf(oldEl);
    const extra = top + bottom;
    let target = tallOf(newEl);
    stage.style.height = `${from}px`;
    running.current = true;
    height.current = from;

    const step = Math.max(3, opts.pitch);
    const width = root.clientWidth;
    const tall = extra + Math.max(from, target);
    const point =
      typeof opts.origin === "object"
        ? opts.origin
        : (press.current ?? { x: root.offsetWidth / 2, y: root.offsetHeight / 2 });
    press.current = null;
    const cx = point.x - root.clientLeft;
    const cy = point.y - root.clientTop;
    const sx = left;
    const sy = top - BLEED;
    const reach = Math.max(
      Math.hypot(cx, cy),
      Math.hypot(width - cx, cy),
      Math.hypot(cx, tall - cy),
      Math.hypot(width - cx, tall - cy),
    );
    const end = reach + NEW_BAND + 4;

    const dotR = step * 0.38;
    const dots = `radial-gradient(circle at ${step / 2}px ${step / 2}px, #000 ${dotR}px, transparent ${dotR + 0.75}px)`;
    for (const el of [oldEl, newEl]) {
      el.style.setProperty("mask-size", `100% 100%, ${step}px ${step}px, 100% 100%`);
      el.style.setProperty("mask-repeat", "no-repeat, repeat, no-repeat");
      el.style.setProperty("mask-position", `0 0, ${-sx}px ${-sy}px, 0 0`);
      el.style.setProperty("mask-composite", "add, intersect, add");
    }
    const at = `circle at ${cx - sx}px ${cy - sy}px`;
    const paintMasks = (r: number) => {
      oldEl.style.setProperty(
        "mask-image",
        `radial-gradient(${at}, transparent ${r + OLD_BAND}px, #000 ${r + OLD_BAND + 1}px), ${dots}, radial-gradient(${at}, transparent ${r - 4}px, #000 ${r + OLD_BAND}px)`,
      );
      newEl.style.setProperty(
        "mask-image",
        `radial-gradient(${at}, #000 ${r - NEW_BAND}px, transparent ${r - NEW_BAND + 1}px), ${dots}, radial-gradient(${at}, #000 ${r - NEW_BAND}px, transparent ${r + 2}px)`,
      );
    };
    paintMasks(0);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const night = isNight(root);
    const maxR = step * 0.47;
    const cell = Math.ceil(maxR * dpr * 2 * (night ? GLOW : 1)) + 2;
    const atlas = atlasRef.current ?? document.createElement("canvas");
    atlasRef.current = atlas;
    atlas.width = cell * BUCKETS;
    atlas.height = cell;
    const paint = atlas.getContext("2d");
    if (paint) {
      const list = opts.colors.length > 0 ? opts.colors : DEFAULT_COLORS;
      const stops = list.map((c) => toRgba(night ? c : `color-mix(in oklab, ${c} 86%, var(--foreground))`, root));
      const ink = toRgba("var(--foreground)", root);
      const edge = step * 0.5;
      for (let b = 0; b < BUCKETS; b++) {
        const d = LEAD - (b / (BUCKETS - 1)) * (LEAD + TAIL);
        const q = Math.min(1, Math.max(0, -d) / (TAIL * 0.7));
        let tone = ramp(stops, q);
        if (!night && d > 0) tone = mix(tone, ink, Math.min(1, d / edge));
        const mid = b * cell + cell / 2;
        if (night) {
          const glow = paint.createRadialGradient(mid, cell / 2, 0, mid, cell / 2, cell / 2 - 1);
          glow.addColorStop(0, rgba(tone, 1));
          glow.addColorStop(0.8 / GLOW, rgba(tone, 0.85));
          glow.addColorStop(1 / GLOW, rgba(tone, 0.32));
          glow.addColorStop(1, rgba(tone, 0));
          paint.fillStyle = glow;
          paint.fillRect(b * cell, 0, cell, cell);
        } else {
          paint.fillStyle = rgba(tone, 0.88 - 0.26 * q);
          paint.beginPath();
          paint.arc(mid, cell / 2, maxR * dpr, 0, Math.PI * 2);
          paint.fill();
        }
      }
    }

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(tall * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${tall}px`;
    ctx.globalCompositeOperation = night ? "lighter" : "source-over";
    const cols = Math.ceil(width / step);
    const rows = Math.ceil(tall / step);

    const draw = (r: number, visible: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const outer = r + LEAD;
      const r0 = Math.max(0, Math.floor((cy - outer) / step));
      const r1 = Math.min(rows - 1, Math.ceil((cy + outer) / step), Math.ceil(visible / step));
      for (let row = r0; row <= r1; row++) {
        const y = (row + 0.5) * step;
        const dy = y - cy;
        const span = Math.sqrt(Math.max(0, outer * outer - dy * dy));
        const c0 = Math.max(0, Math.floor((cx - span) / step));
        const c1 = Math.min(cols - 1, Math.ceil((cx + span) / step));
        for (let col = c0; col <= c1; col++) {
          const x = (col + 0.5) * step;
          const d = Math.hypot(x - cx, dy) - r;
          if (d > LEAD || d < -TAIL) continue;
          const f = d > 0 ? Math.exp(-((d / AHEAD) ** 2)) : Math.exp(-((d / BEHIND) ** 2));
          if (f < 0.06) continue;
          const b = Math.round(((LEAD - d) / (LEAD + TAIL)) * (BUCKETS - 1));
          const size = f * cell;
          ctx.drawImage(atlas, b * cell, 0, cell, cell, x * dpr - size / 2, y * dpr - size / 2, size, size);
        }
      }
    };

    let start = -1;
    let last = 0;
    let h = from;
    let v = 0;
    const frame = (now: number) => {
      if (!live) return;
      if (start < 0) {
        start = now;
        last = now;
      }
      const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
      last = now;
      const t = Math.min(1, (now - start) / Math.max(1, latest.current.duration));
      const r = end * ease(t);
      target = tallOf(newEl);
      v += (-STIFFNESS * (h - target) - DAMPING * v) * dt;
      h += v * dt;
      const settled = Math.abs(h - target) < 0.5 && Math.abs(v) < 4;
      if (settled) {
        h = target;
        v = 0;
      }
      height.current = h;
      stage.style.height = `${h}px`;
      paintMasks(r);
      draw(r, extra + h);
      if (t >= 1 && settled) {
        canvas.width = 0;
        canvas.height = 0;
        canvas.style.removeProperty("width");
        canvas.style.removeProperty("height");
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      live = false;
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [leaving, reduce]);

  return (
    <div {...props} aria-busy={leaving ? true : undefined} className={cn("relative isolate", className)}>
      <div ref={stageRef} className="relative flow-root">
        {leaving ? (
          <div
            key={keyOf(leaving.key)}
            ref={oldRef}
            inert
            aria-hidden="true"
            className="absolute inset-x-0 top-0 flow-root"
          >
            {leaving.node}
          </div>
        ) : null}
        <div key={keyOf(shownKey)} ref={newRef} className="flow-root outline-none">
          {children}
        </div>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip rounded-[inherit]">
        <canvas ref={canvasRef} width={0} height={0} className="absolute top-0 left-0" />
      </div>
    </div>
  );
}

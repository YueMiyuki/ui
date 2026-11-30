"use client";

import { useReducedMotion } from "motion/react";
import { type ComponentProps, type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { type PointerMotion, usePointerIntent, usePointerMotion } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface LandingCursorProps extends ComponentProps<"div"> {
  size?: number;
  color?: string;
  stretch?: number;
  selector?: string;
  padding?: number;
  hideNative?: boolean;
  disabled?: boolean;
}

const TARGETS =
  ':is(a[href],button,input:not([type="hidden"]),select,textarea,label:has(input,select,textarea),[role="button"],[role="link"],[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],[role="menuitem"],[role="option"],[data-cursor-target]):not(label :is(input,select,textarea))';

interface Spring {
  k: number;
  c: number;
  m: number;
}

interface Axis {
  v: number;
  to: number;
  dv: number;
}

interface Settings {
  size: number;
  stretch: number;
  padding: number;
  hideNative: boolean;
  reduce: boolean;
}

const FOLLOW: Spring = { k: 2400, c: 62, m: 0.5 };
const SETTLE: Spring = { k: 420, c: 34, m: 1 };
const QUICK: Spring = { k: 700, c: 48, m: 1 };
const GATHER: Spring = { k: 900, c: 56, m: 1 };
const AWAY = 700;
const SLOW = 200;
const GIVE = 0.15;
const FADE = 60;
const CORNER = 4;
const clock = () => performance.now();

function axis(v: number): Axis {
  return { v, to: v, dv: 0 };
}

function advance(a: Axis, s: Spring, dt: number, eps: number) {
  let t = dt;
  while (t > 0) {
    const h = Math.min(t, 0.004);
    a.dv += ((-s.k * (a.v - a.to) - s.c * a.dv) / s.m) * h;
    a.v += a.dv * h;
    t -= h;
  }
  if (Math.abs(a.v - a.to) > eps || Math.abs(a.dv) > eps * 10) return true;
  a.v = a.to;
  a.dv = 0;
  return false;
}

function createCursor() {
  return {
    root: null as HTMLDivElement | null,
    dot: null as HTMLDivElement | null,
    opts: { size: 14, stretch: 1, padding: 4, hideNative: true, reduce: false } as Settings,
    x: axis(0),
    y: axis(0),
    w: axis(14),
    h: axis(14),
    r: axis(7),
    ex: axis(0),
    ey: axis(0),
    g: axis(1),
    p: axis(1),
    m: axis(0),
    active: false,
    jump: true,
    fading: 0,
    hovered: null as Element | null,
    landed: null as Element | null,
    kept: null as Element | null,
    aimed: null as Element | null,
    away: false,
    pressed: false,
    cx: 0,
    cy: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    movedAt: Number.NEGATIVE_INFINITY,
    resting: true,
    raf: 0,
    last: 0,
    painted: [-1, -1, -1, -1],
    corners: new WeakMap<Element, number>(),
  };
}

type Cursor = ReturnType<typeof createCursor>;

function frameOf(root: HTMLElement) {
  const box = root.getBoundingClientRect();
  const k = root.offsetWidth && box.width ? box.width / root.offsetWidth : 1;
  return {
    k,
    ox: box.left + (root.clientLeft - root.scrollLeft) * k,
    oy: box.top + (root.clientTop - root.scrollTop) * k,
  };
}

function over(el: Element, x: number, y: number) {
  const r = el.getBoundingClientRect();
  return x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1;
}

function radiusOf(el: Element, w: number, h: number) {
  const value = getComputedStyle(el).borderTopLeftRadius;
  const n = Number.parseFloat(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return value.endsWith("%") ? (n / 100) * Math.min(w, h) : n;
}

function cornerOf(c: Cursor, el: Element, w: number, h: number) {
  let r = c.corners.get(el);
  if (r === undefined) {
    r = radiusOf(el, w, h);
    const inner = el.firstElementChild;
    if (!r && inner) {
      const a = el.getBoundingClientRect();
      const b = inner.getBoundingClientRect();
      if (Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2) r = radiusOf(inner, w, h);
    }
    r = Math.max(r, CORNER);
    c.corners.set(el, r);
  }
  return Math.min(r, Math.min(w, h) / 2);
}

function paintState(c: Cursor) {
  c.dot?.setAttribute("data-state", c.landed ? "wrap" : "dot");
}

function paintShown(c: Cursor) {
  c.dot?.toggleAttribute("data-shown", c.active && !(c.fading > clock()));
}

const n2 = (v: number) => v.toFixed(2);
const n4 = (v: number) => v.toFixed(4);

function paint(c: Cursor) {
  const dot = c.dot;
  if (!dot) return;
  const m = Math.min(1, Math.max(0, c.m.v));
  const loose = (1 - m) * (1 - m);
  const raw = Math.hypot(c.ex.v, c.ey.v);
  const e = raw * loose;
  let a = 1;
  let b = 0;
  let d = 1;
  if (e > 1e-4) {
    const ux = c.ex.v / raw;
    const uy = c.ey.v / raw;
    const long = 1 + e;
    const thin = 1 / long;
    a = long * ux * ux + thin * uy * uy;
    d = long * uy * uy + thin * ux * ux;
    b = (long - thin) * ux * uy;
  }
  const w = Math.max(1, c.w.v);
  const h = Math.max(1, c.h.v);
  const r = Math.max(0, c.r.v);
  const inset = ((1 - c.p.v) * Math.min(w, h)) / 2;
  const sx = Math.max(0.01, ((w - 2 * inset) / w) * c.g.v);
  const sy = Math.max(0.01, ((h - 2 * inset) / h) * c.g.v);
  dot.style.transform = `translate3d(${n2(c.x.v - w / 2)}px, ${n2(c.y.v - h / 2)}px, 0) matrix(${n4(a * sx)}, ${n4(b * sx)}, ${n4(b * sy)}, ${n4(d * sy)}, 0, 0)`;
  const done = c.painted;
  if (Math.abs(w - done[0]) > 0.01) {
    dot.style.width = `${n2(w)}px`;
    done[0] = w;
  }
  if (Math.abs(h - done[1]) > 0.01) {
    dot.style.height = `${n2(h)}px`;
    done[1] = h;
  }
  if (Math.abs(r - done[2]) > 0.01) {
    dot.style.borderRadius = `${n2(r)}px`;
    done[2] = r;
  }
  if (Math.abs(m - done[3]) > 0.002 || (m !== done[3] && (m === 0 || m === 1))) {
    dot.style.setProperty("--miyuki-landing-cursor-fill", `${n2(85 - 77 * m)}%`);
    dot.style.setProperty("--miyuki-landing-cursor-line", `${n2(40 * m)}%`);
    dot.style.setProperty("--miyuki-landing-cursor-halo", `${n2(55 * (1 - m))}%`);
    done[3] = m;
  }
}

function wake(c: Cursor) {
  if (c.raf || !c.active) return;
  if (clock() - c.last > 34) c.last = clock() - 16;
  const loop = () => {
    c.raf = 0;
    if (tick(c)) c.raf = requestAnimationFrame(loop);
  };
  c.raf = requestAnimationFrame(loop);
}

function changed(c: Cursor) {
  if (c.opts.reduce && c.active) {
    c.fading = clock() + FADE;
    paintShown(c);
  } else paintState(c);
  wake(c);
}

function land(c: Cursor, el: Element) {
  c.kept = null;
  c.away = false;
  if (c.landed === el) return;
  c.landed = el;
  changed(c);
}

function release(c: Cursor, carry: boolean) {
  if (!c.landed) return;
  c.landed = null;
  c.kept = null;
  if (carry && c.root && !c.opts.reduce && clock() - c.movedAt < 60) {
    const { k } = frameOf(c.root);
    c.x.dv = c.vx / k;
    c.y.dv = c.vy / k;
  }
  changed(c);
}

function activate(c: Cursor, x: number, y: number) {
  if (c.active) return;
  c.active = true;
  c.jump = true;
  c.fading = 0;
  c.cx = x;
  c.cy = y;
  c.root?.toggleAttribute("data-hide-native", c.opts.hideNative);
  paintState(c);
  paintShown(c);
  wake(c);
}

function deactivate(c: Cursor) {
  if (c.raf) cancelAnimationFrame(c.raf);
  c.raf = 0;
  c.active = false;
  c.landed = null;
  c.kept = null;
  c.aimed = null;
  c.away = false;
  c.pressed = false;
  c.fading = 0;
  c.root?.removeAttribute("data-hide-native");
  paintShown(c);
}

function tick(c: Cursor) {
  const { root, dot } = c;
  if (!root || !dot || !c.active) return false;
  const now = clock();
  const dt = Math.min(Math.max(now - c.last, 0), 34) / 1000;
  c.last = now;
  const o = c.opts;
  const f = frameOf(root);
  const px = (c.cx - f.ox) / f.k;
  const py = (c.cy - f.oy) / f.k;
  const age = now - c.movedAt;
  const speed = (c.speed / f.k) * (age <= 34 ? 1 : Math.exp((34 - age) / 40));

  if (c.landed && !c.landed.isConnected) release(c, false);
  if (c.kept && (speed > AWAY || !over(c.kept, c.cx, c.cy))) release(c, true);
  if (c.landed && speed > AWAY) {
    release(c, true);
    c.away = true;
  } else if (c.away && speed < SLOW) {
    c.away = false;
    if (c.hovered && over(c.hovered, c.cx, c.cy)) land(c, c.hovered);
  }

  const el = c.landed;
  if (el) {
    const r = el.getBoundingClientRect();
    const w = r.width / f.k;
    const h = r.height / f.k;
    const mx = (r.left - f.ox) / f.k + w / 2;
    const my = (r.top - f.oy) / f.k + h / 2;
    const gx = o.reduce ? 0 : GIVE * (px - mx);
    const gy = o.reduce ? 0 : GIVE * (py - my);
    const ow = w + 2 * o.padding + Math.abs(gx);
    const oh = h + 2 * o.padding + Math.abs(gy);
    c.x.to = mx + gx / 2;
    c.y.to = my + gy / 2;
    c.w.to = ow;
    c.h.to = oh;
    c.r.to = Math.min(cornerOf(c, el, w, h) + o.padding, Math.min(ow, oh) / 2);
    c.ex.to = 0;
    c.ey.to = 0;
    c.g.to = 1;
    c.m.to = 1;
  } else {
    c.x.to = px;
    c.y.to = py;
    c.w.to = o.size;
    c.h.to = o.size;
    c.r.to = o.size / 2;
    const e = o.reduce ? 0 : Math.min(1.6, (Math.max(0, o.stretch) * speed) / 900);
    const len = Math.hypot(c.vx, c.vy);
    c.ex.to = len > 0 ? (e * c.vx) / len : 0;
    c.ey.to = len > 0 ? (e * c.vy) / len : 0;
    c.g.to = c.aimed ? 1.2 : 1;
    c.m.to = 0;
  }
  c.p.to = c.pressed ? 0.92 : 1;

  let moving = false;
  if (c.fading > now) moving = true;
  else {
    if (c.fading) {
      c.fading = 0;
      c.jump = true;
      paintState(c);
      paintShown(c);
    }
    const axes = [c.x, c.y, c.w, c.h, c.r, c.ex, c.ey, c.g, c.p, c.m];
    if (c.jump || o.reduce) {
      for (const a of axes) {
        a.v = a.to;
        a.dv = 0;
      }
      c.jump = false;
    } else {
      const follow = c.landed ? SETTLE : FOLLOW;
      const shape = c.landed ? SETTLE : GATHER;
      if (advance(c.x, follow, dt, 0.02)) moving = true;
      if (advance(c.y, follow, dt, 0.02)) moving = true;
      if (advance(c.w, shape, dt, 0.02)) moving = true;
      if (advance(c.h, shape, dt, 0.02)) moving = true;
      if (advance(c.r, shape, dt, 0.02)) moving = true;
      if (advance(c.m, shape, dt, 0.001)) moving = true;
      if (advance(c.ex, QUICK, dt, 0.001)) moving = true;
      if (advance(c.ey, QUICK, dt, 0.001)) moving = true;
      if (advance(c.g, QUICK, dt, 0.001)) moving = true;
      if (advance(c.p, QUICK, dt, 0.001)) moving = true;
    }
    paint(c);
  }
  return moving || age < 120;
}

export function LandingCursor({
  size = 14,
  color = "var(--foreground)",
  stretch = 1,
  selector = TARGETS,
  padding = 4,
  hideNative = true,
  disabled = false,
  ref,
  className,
  children,
  ...props
}: LandingCursorProps) {
  const reduce = useReducedMotion() ?? false;
  const [c] = useState(createCursor);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    c.opts = { size, stretch, padding, hideNative, reduce };
    if (c.active) c.root?.toggleAttribute("data-hide-native", hideNative);
    wake(c);
  });

  usePointerMotion({
    disabled,
    onMove(m: PointerMotion) {
      c.cx = m.x;
      c.cy = m.y;
      c.vx = m.vx;
      c.vy = m.vy;
      c.speed = m.speed;
      c.movedAt = clock();
      c.resting = false;
      if (!c.active) return;
      tick(c);
      wake(c);
    },
    onRest(m: PointerMotion) {
      c.cx = m.x;
      c.cy = m.y;
      c.vx = 0;
      c.vy = 0;
      c.speed = 0;
      c.resting = true;
      wake(c);
    },
    onLeave() {
      deactivate(c);
    },
  });

  usePointerIntent({
    root: rootRef,
    selector,
    disabled,
    onAim(el) {
      c.aimed = el;
      wake(c);
    },
    onAimEnd(el) {
      if (c.aimed !== el) return;
      c.aimed = null;
      wake(c);
    },
    onIntent(el, { source }) {
      if (source !== "hover") return;
      c.hovered = el;
      land(c, el);
    },
    onIntentEnd(el) {
      if (c.hovered === el) c.hovered = null;
      if (c.landed !== el) return;
      if (c.resting && c.active && over(el, c.cx, c.cy)) c.kept = el;
      else release(c, true);
    },
  });

  useEffect(() => {
    const root = rootRef.current;
    if (disabled || !root) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") deactivate(c);
      else activate(c, e.clientX, e.clientY);
    };
    const down = (e: PointerEvent) => {
      move(e);
      if (e.pointerType === "touch" || e.button !== 0) return;
      c.pressed = true;
      wake(c);
    };
    const up = () => {
      if (!c.pressed) return;
      c.pressed = false;
      wake(c);
    };
    const leave = () => deactivate(c);
    const nudge = () => wake(c);
    const sizes = new ResizeObserver(nudge);
    sizes.observe(root);
    const passive = { passive: true };
    root.addEventListener("pointermove", move, passive);
    root.addEventListener("pointerdown", down, passive);
    root.addEventListener("pointerleave", leave);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    document.addEventListener("scroll", nudge, { capture: true, passive: true });
    return () => {
      sizes.disconnect();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.removeEventListener("scroll", nudge, { capture: true });
      deactivate(c);
      c.hovered = null;
    };
  }, [c, disabled]);

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      c.root = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref, c],
  );

  const setDot = useCallback(
    (node: HTMLDivElement | null) => {
      c.dot = node;
      c.painted = [-1, -1, -1, -1];
    },
    [c],
  );

  return (
    <div
      ref={setRoot}
      className={cn("relative isolate data-[hide-native]:cursor-none data-[hide-native]:**:cursor-none!", className)}
      {...props}
    >
      {children}
      <div
        ref={setDot}
        aria-hidden="true"
        data-state="dot"
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-50 box-border border-[1.5px] border-solid opacity-0 will-change-transform",
          "border-[color-mix(in_oklab,var(--miyuki-landing-cursor-color)_var(--miyuki-landing-cursor-line),transparent)]",
          "bg-[color-mix(in_oklab,var(--miyuki-landing-cursor-color)_var(--miyuki-landing-cursor-fill),transparent)]",
          "shadow-[0_0_0_1px_color-mix(in_oklab,var(--background)_var(--miyuki-landing-cursor-halo),transparent)]",
          "transition-opacity duration-150 ease-settle data-[shown]:opacity-100 motion-reduce:duration-[60ms]",
        )}
        style={
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            "--miyuki-landing-cursor-color": color,
            "--miyuki-landing-cursor-fill": "85%",
            "--miyuki-landing-cursor-line": "0%",
            "--miyuki-landing-cursor-halo": "55%",
          } as CSSProperties
        }
      />
    </div>
  );
}

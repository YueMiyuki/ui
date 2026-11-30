"use client";

import { animate, cancelFrame, frame, motionValue, useReducedMotion } from "motion/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export type CornerDockCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface CornerDockProps extends HTMLAttributes<HTMLDivElement> {
  corner?: CornerDockCorner;
  defaultCorner?: CornerDockCorner;
  onCornerChange?: (corner: CornerDockCorner) => void;
  corners?: readonly CornerDockCorner[];
  inset?: number;
  handle?: string;
  throwable?: boolean;
  ref?: Ref<HTMLDivElement>;
}

interface Spring {
  type: "spring";
  stiffness: number;
  damping: number;
}

interface Flight {
  spring: Spring;
  vx?: number;
  vy?: number;
}

interface Sample {
  t: number;
  x: number;
  y: number;
}

interface Area {
  w: number;
  h: number;
  W: number;
  H: number;
  k: number;
}

interface Drag extends Area {
  pointer: number;
  sx: number;
  sy: number;
  bx: number;
  by: number;
  ax: number;
  ay: number;
  trail: Sample[];
  moved: boolean;
  target: CornerDockCorner;
}

interface Live {
  place: CornerDockCorner;
  allowed: CornerDockCorner[];
  inset: number;
  throwable: boolean;
  reduce: boolean;
  commit: (corner: CornerDockCorner) => void;
}

const ALL: CornerDockCorner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];
const FLY: Spring = { type: "spring", stiffness: 220, damping: 24 };
const SETTLE: Spring = { type: "spring", stiffness: 420, damping: 34 };
const COAST = 0.18;
const RECENT = 80;
const STALE = 50;
const START = 3;
const LEAN = 4;
const TOP_SPEED = 4000;
const GRIP = "data-corner-dock-grip";
const CONTROLS =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [role="spinbutton"], [role="tab"], [role="menuitem"], [role="option"], [contenteditable]:not([contenteditable="false"])';
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const NAMES: Record<CornerDockCorner, string> = {
  "top-left": "top left",
  "top-right": "top right",
  "bottom-left": "bottom left",
  "bottom-right": "bottom right",
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const isRight = (c: CornerDockCorner) => c.endsWith("right");
const isBottom = (c: CornerDockCorner) => c.startsWith("bottom");
const grid = (c: CornerDockCorner) => [isRight(c) ? 1 : 0, isBottom(c) ? 1 : 0] as const;

function fit(corner: CornerDockCorner, allowed: CornerDockCorner[]) {
  if (allowed.includes(corner)) return corner;
  const [cx, cy] = grid(corner);
  let best = allowed[0];
  let bd = Number.POSITIVE_INFINITY;
  for (const c of allowed) {
    const [x, y] = grid(c);
    const d = Math.abs(x - cx) * 2 + Math.abs(y - cy);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

function neighbour(from: CornerDockCorner, [dx, dy]: [number, number], allowed: CornerDockCorner[]) {
  const [fx, fy] = grid(from);
  let best: CornerDockCorner | undefined;
  let bd = Number.POSITIVE_INFINITY;
  for (const c of allowed) {
    const [x, y] = grid(c);
    if (dx ? (x - fx) * dx <= 0 : (y - fy) * dy <= 0) continue;
    const d = dx ? Math.abs(y - fy) : Math.abs(x - fx);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

function anchor(c: CornerDockCorner, a: Area, inset: number) {
  return { x: isRight(c) ? a.W - inset - a.w : inset, y: isBottom(c) ? a.H - inset - a.h : inset };
}

function place(c: CornerDockCorner, inset: number) {
  return {
    [isBottom(c) ? "bottom" : "top"]: inset,
    [isRight(c) ? "right" : "left"]: inset,
  };
}

function measure(el: HTMLElement): Area | null {
  const parent = el.offsetParent as HTMLElement | null;
  const root = document.documentElement;
  const viewport = !parent || (parent === document.body && getComputedStyle(parent).position === "static");
  if (!parent && getComputedStyle(el).position !== "fixed") return null;
  const box = viewport ? root : parent;
  const scale = viewport || box.offsetWidth === 0 ? 1 : box.getBoundingClientRect().width / box.offsetWidth;
  return {
    w: el.offsetWidth,
    h: el.offsetHeight,
    W: box.clientWidth,
    H: box.clientHeight,
    k: scale > 0 ? scale : 1,
  };
}

function heading(trail: Sample[], at: number, k: number) {
  const recent = trail.filter((p) => at - p.t <= RECENT);
  if (recent.length < 2 || at - recent[recent.length - 1].t > STALE) return { vx: 0, vy: 0 };
  const a = recent[0];
  const b = recent[recent.length - 1];
  const dt = (b.t - a.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  return { vx: (b.x - a.x) / k / dt, vy: (b.y - a.y) / k / dt };
}

function createDock(deps: {
  panel: { current: HTMLDivElement | null };
  status: { current: HTMLSpanElement | null };
  ghosts: Map<CornerDockCorner, HTMLDivElement>;
  live: { current: Live };
}) {
  const { panel, status, ghosts, live } = deps;
  const x = motionValue(0);
  const y = motionValue(0);
  const r = motionValue(0);
  const o = motionValue(1);
  let drag: Drag | null = null;
  let flight: Flight | null = null;
  let shown: CornerDockCorner | null = null;
  let speak = false;
  let token = 0;
  let ticking = false;
  let fading: ReturnType<typeof setTimeout> | undefined;

  const write = () => {
    const el = panel.current;
    if (!el) return;
    const tx = x.get();
    const ty = y.get();
    const tr = r.get();
    el.style.transform =
      Math.abs(tx) < 0.01 && Math.abs(ty) < 0.01 && Math.abs(tr) < 0.001
        ? ""
        : `translate3d(${tx}px, ${ty}px, 0) rotate(${tr}deg)`;
    const op = o.get();
    el.style.opacity = op >= 1 ? "" : String(clamp(op, 0, 1));
  };

  const announce = (c: CornerDockCorner) => {
    const el = status.current;
    if (el) el.textContent = `Docked ${NAMES[c]}.`;
  };

  const reveal = (d: Drag) => {
    clearTimeout(fading);
    const el = panel.current;
    const radius = el ? getComputedStyle(el).borderRadius : "";
    for (const [c, g] of ghosts) {
      g.style.width = `${d.w}px`;
      g.style.height = `${d.h}px`;
      g.style.borderRadius = radius;
      g.toggleAttribute("data-target", c === d.target);
      g.setAttribute("data-shown", "");
    }
    el?.setAttribute("data-dragging", "");
  };

  const mark = (target: CornerDockCorner) => {
    for (const [c, g] of ghosts) g.toggleAttribute("data-target", c === target);
  };

  const conceal = (target: CornerDockCorner | null) => {
    panel.current?.removeAttribute("data-dragging");
    for (const [c, g] of ghosts) if (c !== target) g.removeAttribute("data-shown");
    clearTimeout(fading);
    fading = setTimeout(() => {
      for (const g of ghosts.values()) g.removeAttribute("data-shown");
    }, 240);
  };

  const pick = (d: Drag, vx: number, vy: number) => {
    const { allowed, inset, throwable } = live.current;
    const cx = d.ax + x.get() + (throwable ? vx * COAST : 0);
    const cy = d.ay + y.get() + (throwable ? vy * COAST : 0);
    let best = allowed[0];
    let bd = Number.POSITIVE_INFINITY;
    for (const c of allowed) {
      const a = anchor(c, d, inset);
      const dd = (a.x - cx) ** 2 + (a.y - cy) ** 2;
      if (dd < bd) {
        bd = dd;
        best = c;
      }
    }
    return best;
  };

  const tick = ({ timestamp, delta }: { timestamp: number; delta: number }) => {
    const d = drag;
    if (!d) {
      stopTick();
      return;
    }
    const v = heading(d.trail, timestamp, d.k);
    const goal = live.current.reduce || !d.moved ? 0 : LEAN * Math.tanh(v.vx / 1000);
    const now = r.get();
    r.set(now + (goal - now) * (1 - Math.exp(-clamp(delta, 0, 50) / 70)));
    if (!d.moved) return;
    const target = pick(d, v.vx, v.vy);
    if (target !== d.target) {
      d.target = target;
      mark(target);
    }
  };

  const startTick = () => {
    if (ticking) return;
    ticking = true;
    frame.update(tick, true);
  };

  function stopTick() {
    if (!ticking) return;
    ticking = false;
    cancelFrame(tick);
  }

  const fly = (f: Flight | null) => {
    flight = null;
    const id = ++token;
    if (live.current.reduce) {
      x.stop();
      y.stop();
      r.stop();
      if (Math.abs(x.get()) < 0.5 && Math.abs(y.get()) < 0.5) {
        x.jump(0);
        y.jump(0);
        r.jump(0);
        o.jump(1);
        return;
      }
      animate(o, 0, { duration: 0.075, ease: "easeOut" }).then(() => {
        if (id !== token) return;
        x.jump(0);
        y.jump(0);
        r.jump(0);
        animate(o, 1, { duration: 0.075, ease: "easeOut" });
      });
      return;
    }
    o.jump(1);
    const spring = f?.spring ?? SETTLE;
    animate(x, 0, { ...spring, velocity: f?.vx ?? x.getVelocity() });
    animate(y, 0, { ...spring, velocity: f?.vy ?? y.getVelocity() });
    animate(r, 0, SETTLE);
  };

  const go = (target: CornerDockCorner, f: Flight) => {
    flight = f;
    if (target === shown) {
      fly(f);
      return;
    }
    speak = true;
    live.current.commit(target);
    requestAnimationFrame(() => {
      if (flight !== f) return;
      speak = false;
      fly(f);
    });
  };

  const release = (d: Drag, vx: number, vy: number, cancel: boolean) => {
    drag = null;
    stopTick();
    const target = cancel ? (shown ?? live.current.place) : pick(d, vx, vy);
    conceal(d.moved ? target : null);
    const carry = live.current.throwable ? 1 : 0.3;
    go(target, {
      spring: FLY,
      vx: clamp(vx, -TOP_SPEED, TOP_SPEED) * carry,
      vy: clamp(vy, -TOP_SPEED, TOP_SPEED) * carry,
    });
  };

  return {
    attach() {
      const offs = [x, y, r, o].map((v) => v.on("change", write));
      write();
      return () => {
        for (const off of offs) off();
        stopTick();
        clearTimeout(fading);
        for (const v of [x, y, r, o]) v.stop();
      };
    },
    rebase(next: CornerDockCorner) {
      const prev = shown;
      shown = next;
      if (!prev || prev === next) return;
      const el = panel.current;
      const area = el ? measure(el) : null;
      if (!area) return;
      const { inset } = live.current;
      const a = anchor(prev, area, inset);
      const b = anchor(next, area, inset);
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const vx = x.getVelocity();
      const vy = y.getVelocity();
      x.jump(x.get() + dx);
      y.jump(y.get() + dy);
      const d = drag;
      if (d) {
        d.bx += dx;
        d.by += dy;
        d.ax = b.x;
        d.ay = b.y;
        return;
      }
      const f = flight;
      fly({ spring: f?.spring ?? SETTLE, vx: f?.vx ?? vx, vy: f?.vy ?? vy });
      if (speak) {
        speak = false;
        announce(next);
      }
    },
    down(e: PointerEvent<HTMLDivElement>, handle: string | undefined) {
      if (drag || !e.isPrimary || e.button !== 0) return;
      const el = e.currentTarget;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const grip = handle ? target.closest(handle) : el;
      if (!grip || !el.contains(grip)) return;
      const control = target.closest(CONTROLS);
      if (control && control !== grip && grip.contains(control)) return;
      const area = measure(el);
      if (!area) return;
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      token++;
      flight = null;
      x.stop();
      y.stop();
      r.stop();
      o.stop();
      o.jump(1);
      const from = shown ?? live.current.place;
      const a = anchor(from, area, live.current.inset);
      drag = {
        ...area,
        pointer: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        bx: x.get(),
        by: y.get(),
        ax: a.x,
        ay: a.y,
        trail: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
        moved: false,
        target: from,
      };
      startTick();
    },
    move(e: PointerEvent<HTMLDivElement>) {
      const d = drag;
      if (!d || e.pointerId !== d.pointer) return;
      d.trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (d.trail.length > 16) d.trail.shift();
      const dx = (e.clientX - d.sx) / d.k;
      const dy = (e.clientY - d.sy) / d.k;
      if (!d.moved && Math.hypot(dx, dy) >= START) {
        d.moved = true;
        reveal(d);
      }
      x.set(d.bx + dx);
      y.set(d.by + dy);
    },
    up(e: PointerEvent<HTMLDivElement>) {
      const d = drag;
      if (!d || e.pointerId !== d.pointer) return;
      if (e.type !== "pointerup") {
        release(d, 0, 0, e.type === "pointercancel");
        return;
      }
      const last = d.trail[d.trail.length - 1];
      if (!last || last.x !== e.clientX || last.y !== e.clientY) {
        d.trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
        x.set(d.bx + (e.clientX - d.sx) / d.k);
        y.set(d.by + (e.clientY - d.sy) / d.k);
      }
      const v = heading(d.trail, e.timeStamp, d.k);
      release(d, v.vx, v.vy, false);
    },
    key(e: KeyboardEvent<HTMLDivElement>) {
      if (e.target !== e.currentTarget || drag || e.altKey || e.ctrlKey || e.metaKey) return;
      const dir = ARROWS[e.key];
      if (!dir) return;
      e.preventDefault();
      const next = neighbour(shown ?? live.current.place, dir, live.current.allowed);
      if (next) go(next, { spring: SETTLE });
    },
  };
}

export function CornerDock({
  corner,
  defaultCorner = "bottom-right",
  onCornerChange,
  corners = ALL,
  inset = 16,
  handle,
  throwable = true,
  className,
  style,
  children,
  ref,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onKeyDown,
  "aria-describedby": describedBy,
  ...props
}: CornerDockProps) {
  const reduce = useReducedMotion() === true;
  const [inner, setInner] = useState<CornerDockCorner>(defaultCorner);
  const valid = corners.filter((c, i) => ALL.includes(c) && corners.indexOf(c) === i);
  const allowed = valid.length ? valid : ALL;
  const at = fit(corner ?? inner, allowed);
  const hint = useId();
  const panel = useRef<HTMLDivElement | null>(null);
  const status = useRef<HTMLSpanElement | null>(null);
  const [ghosts] = useState(() => new Map<CornerDockCorner, HTMLDivElement>());
  const live = useRef<Live>({
    place: at,
    allowed,
    inset,
    throwable,
    reduce,
    commit: () => {},
  });
  const [dock] = useState(() => createDock({ panel, status, ghosts, live }));

  useLayoutEffect(() => {
    live.current = {
      place: at,
      allowed,
      inset,
      throwable,
      reduce,
      commit: (next) => {
        if (corner === undefined) setInner(next);
        onCornerChange?.(next);
      },
    };
  });

  useEffect(() => dock.attach(), [dock]);

  useLayoutEffect(() => {
    dock.rebase(at);
  }, [dock, at]);

  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !handle) return;
    const marked = new Set<Element>();
    const apply = () => {
      let found: NodeListOf<Element>;
      try {
        found = el.querySelectorAll(handle);
      } catch {
        return;
      }
      for (const node of found) {
        if (marked.has(node)) continue;
        node.setAttribute(GRIP, "");
        marked.add(node);
      }
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(el, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      for (const node of marked) node.removeAttribute(GRIP);
    };
  }, [handle]);

  const setRef = (el: HTMLDivElement | null) => {
    panel.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <>
      {allowed.map((c) => (
        <div
          key={c}
          ref={(el) => {
            if (el) ghosts.set(c, el);
            else ghosts.delete(c);
          }}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute z-20 rounded-xl border-[1.5px] border-dashed border-foreground/35 bg-background/20 opacity-0",
            "transition-[opacity,border-color,background-color] duration-[120ms] ease-settle",
            "data-[shown]:opacity-100 data-[shown]:duration-200 data-[target]:border-brand data-[target]:bg-brand/25 ink:data-[target]:bg-brand/15",
          )}
          style={place(c, inset)}
        />
      ))}
      <div
        role="group"
        aria-roledescription="movable panel"
        tabIndex={0}
        {...props}
        ref={setRef}
        data-corner={at}
        aria-describedby={describedBy ? `${hint} ${describedBy}` : hint}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (!e.defaultPrevented) dock.down(e, handle);
        }}
        onPointerMove={(e) => {
          onPointerMove?.(e);
          dock.move(e);
        }}
        onPointerUp={(e) => {
          onPointerUp?.(e);
          dock.up(e);
        }}
        onPointerCancel={(e) => {
          onPointerCancel?.(e);
          dock.up(e);
        }}
        onLostPointerCapture={(e) => {
          onLostPointerCapture?.(e);
          dock.up(e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!e.defaultPrevented) dock.key(e);
        }}
        className={cn(
          "absolute z-30 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none",
          "transition-shadow duration-200 ease-settle focus-visible:ring-[3px] focus-visible:ring-ring data-[dragging]:shadow-xl",
          handle
            ? "[&_[data-corner-dock-grip]]:cursor-grab [&_[data-corner-dock-grip]]:touch-none [&_[data-corner-dock-grip]]:select-none [&_[data-corner-dock-grip]]:[-webkit-touch-callout:none] data-[dragging]:[&_[data-corner-dock-grip]]:cursor-grabbing"
            : "cursor-grab touch-none select-none [-webkit-touch-callout:none] data-[dragging]:cursor-grabbing",
          className,
        )}
        style={{ ...style, ...place(at, inset) }}
      >
        {children}
      </div>
      <span id={hint} hidden>
        Arrow keys move it to another corner.
      </span>
      <span ref={status} className="sr-only" aria-live="polite" aria-atomic="true" />
    </>
  );
}

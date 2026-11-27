"use client";

import { animate, cancelFrame, frame, type MotionValue, motion, useMotionValue, useReducedMotion } from "motion/react";
import {
  Children,
  createContext,
  type HTMLAttributes,
  isValidElement,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { pointerReach } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type SnapGridLayout = Record<string, number>;

export interface SnapGridRelease {
  id: string;
  speed: number;
  reach: number;
  cell: number;
  under: number;
}

type Mode = "pointer" | "key";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TileValues {
  x: MotionValue<number>;
  y: MotionValue<number>;
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  z: MotionValue<number>;
  fade: MotionValue<number>;
  el: HTMLDivElement | null;
}

interface Tile extends TileValues {
  gx: number;
  gy: number;
  vx: number;
  vy: number;
}

interface Drag {
  id: string;
  mode: Mode;
  origin: number;
  target: number;
  pointer: number;
  k: number;
  sx: number;
  sy: number;
  bx: number;
  by: number;
  samples: { t: number; x: number; y: number }[];
  trail: { t: number; x: number; y: number }[];
  vx: number;
  vy: number;
}

interface Live {
  homes: Record<string, number>;
  labels: Record<string, string>;
  columns: number;
  rows: number;
  reduce: boolean;
  controlled: boolean;
  throwable: boolean;
  onLayoutChange?: (layout: SnapGridLayout) => void;
  onRelease?: (release: SnapGridRelease) => void;
}

interface Active {
  id: string;
  mode: Mode;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const THROW = 200;
const RECENT = 80;
const LIFT = { type: "spring", stiffness: 700, damping: 38 } as const;
const GLIDE = { type: "spring", stiffness: 620, damping: 44 } as const;
const HINT =
  "Press Space or Enter to pick it up, the arrow keys to move it, Space or Enter to drop it and Escape to put it back.";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function where(cell: number, columns: number) {
  return `row ${Math.floor(cell / columns) + 1}, column ${(cell % columns) + 1}`;
}

function resolve(ids: string[], layout: SnapGridLayout, count: number) {
  const out: Record<string, number> = {};
  const used = new Set<number>();
  for (const id of ids) {
    const cell = layout[id];
    if (Number.isInteger(cell) && cell >= 0 && cell < count && !used.has(cell)) {
      out[id] = cell;
      used.add(cell);
    }
  }
  let next = 0;
  for (const id of ids) {
    if (out[id] !== undefined) continue;
    while (used.has(next)) next++;
    if (next >= count) break;
    out[id] = next;
    used.add(next);
  }
  return out;
}

function swapped(homes: Record<string, number>, id: string, target: number) {
  const from = homes[id];
  const next = { ...homes, [id]: target };
  for (const [other, cell] of Object.entries(homes)) {
    if (other !== id && cell === target) next[other] = from;
  }
  return next;
}

function occupant(homes: Record<string, number>, id: string, cell: number) {
  for (const [other, c] of Object.entries(homes)) if (other !== id && c === cell) return other;
  return undefined;
}

interface BoardDeps {
  live: { current: Live };
  cells: { current: (HTMLDivElement | null)[] };
  glow: {
    x: MotionValue<number>;
    y: MotionValue<number>;
    w: MotionValue<number>;
    h: MotionValue<number>;
    o: MotionValue<number>;
  };
  setActive: (active: Active | null) => void;
  setInner: (layout: SnapGridLayout) => void;
  setMessage: (message: string) => void;
  root: { current: HTMLDivElement | null };
}

function createBoard(deps: BoardDeps) {
  const { live, glow } = deps;
  const tiles = new Map<string, Tile>();
  let rects: Rect[] = [];
  let homes: Record<string, number> = {};
  let drag: Drag | null = null;
  let release: { id: string; vx: number; vy: number } | null = null;
  let ticking = false;
  let pending = false;
  let focused: string | null = null;

  const pos = (cell: number): Rect => rects[cell] ?? { x: 0, y: 0, w: 0, h: 0 };

  const read = () => {
    rects = deps.cells.current
      .slice(0, live.current.columns * live.current.rows)
      .map((el) =>
        el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : { x: 0, y: 0, w: 0, h: 0 },
      );
  };
  const label = (id: string) => live.current.labels[id] ?? id;

  const nearest = (cx: number, cy: number) => {
    let best = 0;
    let bd = Number.POSITIVE_INFINITY;
    rects.forEach((r, i) => {
      const d = (r.x + r.w / 2 - cx) ** 2 + (r.y + r.h / 2 - cy) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };

  const glide = (id: string, tile: Tile, gx: number, gy: number, carry?: { vx: number; vy: number }) => {
    const same = Math.abs(tile.gx - gx) < 0.01 && Math.abs(tile.gy - gy) < 0.01;
    if (same && !carry && (tile.x.isAnimating() || tile.y.isAnimating())) return;
    tile.gx = gx;
    tile.gy = gy;
    const lifted = drag?.id === id;
    const far = Math.abs(tile.x.get() - gx) > 0.25 || Math.abs(tile.y.get() - gy) > 0.25;
    if (!far && !carry) {
      tile.x.jump(gx);
      tile.y.jump(gy);
      if (!lifted) tile.z.set(10);
      return;
    }
    if (live.current.reduce) {
      tile.x.jump(gx);
      tile.y.jump(gy);
      if (!lifted) {
        tile.z.set(10);
        tile.fade.jump(0);
        animate(tile.fade, 1, { duration: 0.16, ease: "easeOut" });
      }
      return;
    }
    if (!lifted) tile.z.set(carry ? 20 : 15);
    const ax = animate(tile.x, gx, { ...SETTLE, velocity: carry?.vx ?? tile.x.getVelocity() });
    const ay = animate(tile.y, gy, { ...SETTLE, velocity: carry?.vy ?? tile.y.getVelocity() });
    Promise.all([ax, ay]).then(() => {
      if (drag?.id !== id && tile.gx === gx && tile.gy === gy) tile.z.set(10);
    });
  };

  const settle = (instant = false) => {
    const view = drag ? swapped(homes, drag.id, drag.target) : homes;
    for (const [id, tile] of tiles) {
      if (drag && drag.mode === "pointer" && drag.id === id) continue;
      const home = homes[id];
      const cell = view[id];
      if (home === undefined || cell === undefined) continue;
      const a = pos(cell);
      const b = pos(home);
      if (instant) {
        tile.gx = a.x - b.x;
        tile.gy = a.y - b.y;
        tile.x.jump(tile.gx);
        tile.y.jump(tile.gy);
        continue;
      }
      let carry: { vx: number; vy: number } | undefined;
      if (release && release.id === id) carry = release;
      else if (tile.vx || tile.vy) carry = { vx: tile.vx, vy: tile.vy };
      tile.vx = 0;
      tile.vy = 0;
      glide(id, tile, a.x - b.x, a.y - b.y, carry);
    }
    release = null;
  };

  const showGlow = (cell: number, instant: boolean) => {
    const r = pos(cell);
    if (instant || live.current.reduce) {
      glow.x.jump(r.x);
      glow.y.jump(r.y);
    } else {
      animate(glow.x, r.x, GLIDE);
      animate(glow.y, r.y, GLIDE);
    }
    animate(glow.o, 1, { duration: 0.12, ease: "easeOut" });
  };

  const hideGlow = () => {
    animate(glow.o, 0, { duration: 0.14, ease: "easeOut" });
  };

  const tick = ({ timestamp, delta }: { timestamp: number; delta: number }) => {
    const d = drag;
    const tile = d ? tiles.get(d.id) : undefined;
    if (!d || !tile || d.mode !== "pointer") {
      stopTick();
      return;
    }
    const s = d.samples;
    s.push({ t: timestamp, x: tile.x.get(), y: tile.y.get() });
    while (s.length > 2 && timestamp - s[0].t > 90) s.shift();
    const first = s[0];
    const dt = (timestamp - first.t) / 1000;
    if (dt > 0.008) {
      d.vx = (tile.x.get() - first.x) / dt;
      d.vy = (tile.y.get() - first.y) / dt;
    }
    const goal = live.current.reduce ? 0 : 3 * Math.tanh(d.vx / 900);
    const r = tile.rotate.get();
    tile.rotate.set(r + (goal - r) * (1 - Math.exp(-clamp(delta, 0, 50) / 60)));
  };

  const startTick = () => {
    if (ticking) return;
    ticking = true;
    frame.update(tick, true);
  };

  const stopTick = () => {
    if (!ticking) return;
    ticking = false;
    cancelFrame(tick);
  };

  const lift = (tile: Tile) => {
    tile.z.set(30);
    if (!live.current.reduce) animate(tile.scale, 1.03, LIFT);
  };

  const retarget = (target: number) => {
    const d = drag;
    if (!d || d.target === target) return;
    d.target = target;
    showGlow(target, false);
    settle();
    if (d.mode === "key") {
      const other = target === d.origin ? undefined : occupant(homes, d.id, target);
      const swap = other ? `, swapping with ${label(other)}` : "";
      deps.setMessage(`${label(d.id)}, ${where(target, live.current.columns)}${swap}.`);
    }
  };

  const heading = (d: Drag, at: number) => {
    const recent = d.trail.filter((p) => at - p.t <= RECENT);
    if (recent.length < 2 || at - recent[recent.length - 1].t > 50) return { vx: 0, vy: 0, speed: 0 };
    const a = recent[0];
    const b = recent[recent.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) return { vx: 0, vy: 0, speed: 0 };
    const vx = (b.x - a.x) / d.k / dt;
    const vy = (b.y - a.y) / d.k / dt;
    return { vx, vy, speed: Math.hypot(vx, vy) };
  };

  const finish = (commit: boolean, at?: number) => {
    const d = drag;
    if (!d) return;
    const tile = tiles.get(d.id);
    let target = commit ? d.target : d.origin;
    let thrown: SnapGridRelease | null = null;
    if (commit && d.mode === "pointer" && tile) {
      const v = at === undefined ? { vx: 0, vy: 0, speed: 0 } : heading(d, at);
      const o = pos(d.origin);
      const cx = o.x + o.w / 2 + tile.x.get();
      const cy = o.y + o.h / 2 + tile.y.get();
      const under = nearest(cx, cy);
      const reach = live.current.throwable && v.speed > THROW ? pointerReach(v.speed) : 0;
      target = reach ? nearest(cx + (v.vx / v.speed) * reach, cy + (v.vy / v.speed) * reach) : under;
      const carry = reach ? 1 : 0.3;
      release = {
        id: d.id,
        vx: clamp(v.vx, -2400, 2400) * carry,
        vy: clamp(v.vy, -2400, 2400) * carry,
      };
      thrown = { id: d.id, speed: v.speed, reach, cell: target, under };
    }
    drag = null;
    stopTick();
    if (tile) {
      if (live.current.reduce) {
        tile.rotate.jump(0);
        tile.scale.jump(1);
      } else {
        animate(tile.rotate, 0, SETTLE);
        animate(tile.scale, 1, SETTLE);
      }
      tile.z.set(20);
    }
    hideGlow();
    deps.setActive(null);
    if (thrown) live.current.onRelease?.(thrown);
    const columns = live.current.columns;
    if (target !== d.origin) {
      const next = swapped(homes, d.id, target);
      const other = occupant(homes, d.id, target);
      const swap = other ? `, ${label(other)} moved to ${where(d.origin, columns)}` : "";
      deps.setMessage(`${label(d.id)} dropped, ${where(target, columns)}${swap}.`);
      pending = true;
      if (!live.current.controlled) deps.setInner(next);
      live.current.onLayoutChange?.(next);
    } else {
      deps.setMessage(
        commit
          ? `${label(d.id)} dropped, ${where(target, columns)}.`
          : `${label(d.id)} back at ${where(target, columns)}.`,
      );
      settle();
    }
  };

  return {
    register(id: string, values: TileValues) {
      const tile: Tile = { ...values, gx: values.x.get(), gy: values.y.get(), vx: 0, vy: 0 };
      tiles.set(id, tile);
      return () => {
        if (tiles.get(id) === tile) tiles.delete(id);
        if (drag?.id === id) {
          drag = null;
          stopTick();
          hideGlow();
        }
      };
    },
    measure() {
      read();
      const first = pos(0);
      glow.w.set(first.w);
      glow.h.set(first.h);
      if (drag) {
        const r = pos(drag.target);
        glow.x.jump(r.x);
        glow.y.jump(r.y);
      }
      settle(true);
    },
    sync(next: Record<string, number>) {
      const ids = Object.keys(next);
      const changed = ids.length !== Object.keys(homes).length || ids.some((id) => homes[id] !== next[id]);
      if (!changed && !pending) return;
      pending = false;
      if (changed && drag) {
        drag = null;
        stopTick();
        hideGlow();
        deps.setActive(null);
      }
      for (const [id, tile] of tiles) {
        const a = homes[id];
        const b = next[id];
        if (a === undefined || b === undefined || a === b) continue;
        const pa = pos(a);
        const pb = pos(b);
        tile.vx = tile.x.getVelocity();
        tile.vy = tile.y.getVelocity();
        tile.x.jump(tile.x.get() + pa.x - pb.x);
        tile.y.jump(tile.y.get() + pa.y - pb.y);
        tile.gx += pa.x - pb.x;
        tile.gy += pa.y - pb.y;
      }
      homes = next;
      settle();
    },
    pointerDown(id: string, e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0 || !e.isPrimary) return;
      const tile = tiles.get(id);
      const root = deps.root.current;
      const origin = homes[id];
      if (!tile || !root || origin === undefined) return;
      if (drag) {
        if (drag.mode === "pointer") return;
        finish(false);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      read();
      const k = root.offsetWidth > 0 ? root.getBoundingClientRect().width / root.offsetWidth : 1;
      tile.x.stop();
      tile.y.stop();
      drag = {
        id,
        mode: "pointer",
        origin,
        target: origin,
        pointer: e.pointerId,
        k: k || 1,
        sx: e.clientX,
        sy: e.clientY,
        bx: tile.x.get(),
        by: tile.y.get(),
        samples: [],
        trail: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
        vx: 0,
        vy: 0,
      };
      lift(tile);
      showGlow(origin, true);
      deps.setActive({ id, mode: "pointer" });
      startTick();
    },
    pointerMove(id: string, e: PointerEvent<HTMLDivElement>) {
      const d = drag;
      if (d?.mode !== "pointer" || d.id !== id || d.pointer !== e.pointerId) return;
      const tile = tiles.get(id);
      if (!tile) return;
      d.trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (d.trail.length > 12) d.trail.shift();
      const x = d.bx + (e.clientX - d.sx) / d.k;
      const y = d.by + (e.clientY - d.sy) / d.k;
      tile.x.set(x);
      tile.y.set(y);
      const o = pos(d.origin);
      retarget(nearest(o.x + o.w / 2 + x, o.y + o.h / 2 + y));
    },
    pointerUp(id: string, e: PointerEvent<HTMLDivElement>) {
      const d = drag;
      if (d?.mode !== "pointer" || d.id !== id || d.pointer !== e.pointerId) return;
      if (e.type !== "pointerup") {
        finish(e.type !== "pointercancel");
        return;
      }
      const last = d.trail[d.trail.length - 1];
      const tile = tiles.get(id);
      if (tile && (!last || last.x !== e.clientX || last.y !== e.clientY)) {
        d.trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
        tile.x.set(d.bx + (e.clientX - d.sx) / d.k);
        tile.y.set(d.by + (e.clientY - d.sy) / d.k);
      }
      finish(true, e.timeStamp);
    },
    keyDown(id: string, e: KeyboardEvent<HTMLDivElement>) {
      if (e.target !== e.currentTarget) return;
      const d = drag;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (e.repeat) return;
        if (d?.id === id && d.mode === "key") {
          finish(true);
          return;
        }
        if (d) return;
        const tile = tiles.get(id);
        const origin = homes[id];
        if (!tile || origin === undefined) return;
        read();
        drag = {
          id,
          mode: "key",
          origin,
          target: origin,
          pointer: -1,
          k: 1,
          sx: 0,
          sy: 0,
          bx: 0,
          by: 0,
          samples: [],
          trail: [],
          vx: 0,
          vy: 0,
        };
        lift(tile);
        showGlow(origin, true);
        deps.setActive({ id, mode: "key" });
        deps.setMessage(`${label(id)} picked up, ${where(origin, live.current.columns)}.`);
        return;
      }
      if (!d || d.id !== id || d.mode !== "key") return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
        return;
      }
      const { columns, rows } = live.current;
      const flip = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
      let c = d.target % columns;
      let r = Math.floor(d.target / columns);
      if (e.key === "ArrowLeft") c -= flip;
      else if (e.key === "ArrowRight") c += flip;
      else if (e.key === "ArrowUp") r--;
      else if (e.key === "ArrowDown") r++;
      else return;
      e.preventDefault();
      retarget(clamp(r, 0, rows - 1) * columns + clamp(c, 0, columns - 1));
    },
    focus(id: string) {
      focused = id;
    },
    blur(id: string) {
      const el = tiles.get(id)?.el;
      queueMicrotask(() => {
        if (focused === id && document.activeElement !== el) focused = null;
      });
      if (drag?.id === id && drag.mode === "key" && el?.isConnected && document.activeElement !== el) {
        queueMicrotask(() => {
          if (drag?.id === id && document.activeElement !== el) finish(false);
        });
      }
    },
    refocus() {
      if (!focused) return;
      const el = tiles.get(focused)?.el;
      const at = document.activeElement;
      if (el?.isConnected && at !== el && (at === null || at === document.body)) el.focus({ preventScroll: true });
    },
    dispose() {
      stopTick();
    },
  };
}

type Board = ReturnType<typeof createBoard>;

const Context = createContext<{
  board: Board;
  homes: Record<string, number>;
  active: Active | null;
  columns: number;
  hint: string;
} | null>(null);

export interface SnapGridProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  columns?: number;
  rows?: number;
  gap?: number;
  layout?: SnapGridLayout;
  defaultLayout?: SnapGridLayout;
  onLayoutChange?: (layout: SnapGridLayout) => void;
  throwable?: boolean;
  onRelease?: (release: SnapGridRelease) => void;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function SnapGrid({
  columns = 4,
  rows = 3,
  gap = 12,
  layout,
  defaultLayout,
  onLayoutChange,
  throwable = true,
  onRelease,
  className,
  style,
  children,
  ref,
  ...props
}: SnapGridProps) {
  const reduce = useReducedMotion() === true;
  const cols = Math.max(1, Math.floor(columns));
  const rowCount = Math.max(1, Math.floor(rows));
  const count = cols * rowCount;
  const hint = useId();
  const [inner, setInner] = useState<SnapGridLayout>(() => defaultLayout ?? {});
  const [active, setActive] = useState<Active | null>(null);
  const [message, setMessage] = useState("");
  const items = Children.toArray(children).flatMap((child) =>
    isValidElement<{ id?: unknown; "aria-label"?: unknown }>(child) && typeof child.props.id === "string"
      ? [
          {
            id: child.props.id,
            label: typeof child.props["aria-label"] === "string" ? child.props["aria-label"] : child.props.id,
          },
        ]
      : [],
  );
  const idKey = items.map((i) => i.id).join("\u0000");
  const current = layout ?? inner;
  const homes = useMemo(() => resolve(idKey ? idKey.split("\u0000") : [], current, count), [idKey, current, count]);
  const frozen = useRef<string[] | null>(null);
  const nodes = Children.toArray(children);
  const keyOf = (node: ReactNode) => (isValidElement(node) ? String(node.key) : "");
  const cellOf = (node: ReactNode) =>
    isValidElement<{ id?: unknown }>(node) && typeof node.props.id === "string" ? homes[node.props.id] : undefined;
  const held = active ? frozen.current : null;
  const ordered = held
    ? [...nodes].sort((a, b) => {
        const ia = held.indexOf(keyOf(a));
        const ib = held.indexOf(keyOf(b));
        return (ia < 0 ? held.length : ia) - (ib < 0 ? held.length : ib);
      })
    : nodes
        .map((node, i) => ({ node, rank: cellOf(node) ?? count + i }))
        .sort((a, b) => a.rank - b.rank)
        .map((entry) => entry.node);

  const root = useRef<HTMLDivElement | null>(null);
  const cells = useRef<(HTMLDivElement | null)[]>([]);
  const live = useRef<Live>({
    homes,
    labels: {},
    columns: cols,
    rows: rowCount,
    reduce,
    controlled: layout !== undefined,
    throwable,
    onLayoutChange,
    onRelease,
  });
  const glowX = useMotionValue(0);
  const glowY = useMotionValue(0);
  const glowW = useMotionValue(0);
  const glowH = useMotionValue(0);
  const glowO = useMotionValue(0);
  const [board] = useState(() =>
    createBoard({
      live,
      cells,
      root,
      glow: { x: glowX, y: glowY, w: glowW, h: glowH, o: glowO },
      setActive,
      setInner,
      setMessage,
    }),
  );

  useLayoutEffect(() => {
    live.current = {
      homes,
      labels: Object.fromEntries(items.map((i) => [i.id, i.label])),
      columns: cols,
      rows: rowCount,
      reduce,
      controlled: layout !== undefined,
      throwable,
      onLayoutChange,
      onRelease,
    };
  });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    board.measure();
    const ro = new ResizeObserver(() => board.measure());
    ro.observe(el);
    return () => {
      ro.disconnect();
      board.dispose();
    };
  }, [board, count]);

  useLayoutEffect(() => {
    board.sync(live.current.homes);
    board.refocus();
    if (!active) frozen.current = ordered.map(keyOf);
  });

  const setRoot = (el: HTMLDivElement | null) => {
    root.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <div
      {...props}
      ref={setRoot}
      role="group"
      className={cn("relative grid", className)}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rowCount}, minmax(88px, 1fr))`,
        gap,
        ...style,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            cells.current[i] = el;
          }}
          aria-hidden="true"
          className="pointer-events-none rounded-xl border border-dashed border-border"
          style={{ gridColumn: (i % cols) + 1, gridRow: Math.floor(i / cols) + 1 }}
        />
      ))}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-[1] rounded-xl border-[1.5px] border-brand bg-brand/[0.07] dark:bg-brand/[0.12]"
        style={{ x: glowX, y: glowY, width: glowW, height: glowH, opacity: glowO }}
      />
      <Context value={{ board, homes, active, columns: cols, hint }}>{ordered}</Context>
      <span id={hint} className="sr-only">
        {HINT}
      </span>
      <span className="sr-only" aria-live="assertive" aria-atomic="true">
        {message}
      </span>
    </div>
  );
}

export interface SnapGridItemProps
  extends Omit<
    HTMLAttributes<HTMLDivElement>,
    "id" | "aria-label" | "children" | "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"
  > {
  id: string;
  "aria-label": string;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function SnapGridItem({
  id,
  "aria-label": label,
  className,
  style,
  children,
  ref,
  ...props
}: SnapGridItemProps) {
  const grid = useContext(Context);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const scale = useMotionValue(1);
  const z = useMotionValue(10);
  const fade = useMotionValue(1);
  const el = useRef<HTMLDivElement | null>(null);
  const board = grid?.board;

  useLayoutEffect(() => {
    if (!board) return;
    return board.register(id, { x, y, rotate, scale, z, fade, el: el.current });
  }, [board, id, x, y, rotate, scale, z, fade]);

  const cell = grid?.homes[id];
  if (!grid || !board || cell === undefined) return null;
  const lifted = grid.active?.id === id;

  const setRef = (node: HTMLDivElement | null) => {
    el.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <motion.div
      {...props}
      ref={setRef}
      role="button"
      tabIndex={0}
      aria-label={`${label}, ${where(cell, grid.columns)}`}
      aria-describedby={grid.hint}
      data-lifted={lifted || undefined}
      onPointerDown={(e) => board.pointerDown(id, e)}
      onPointerMove={(e) => board.pointerMove(id, e)}
      onPointerUp={(e) => board.pointerUp(id, e)}
      onPointerCancel={(e) => board.pointerUp(id, e)}
      onLostPointerCapture={(e) => board.pointerUp(id, e)}
      onKeyDown={(e) => board.keyDown(id, e)}
      onFocus={() => board.focus(id)}
      onBlur={() => board.blur(id)}
      className={cn(
        "relative min-w-0 cursor-grab touch-none rounded-xl border border-border bg-card p-4 text-foreground shadow-sm outline-none select-none [-webkit-touch-callout:none]",
        "transition-shadow duration-200 ease-settle focus-visible:ring-[3px] focus-visible:ring-ring",
        "data-[lifted]:cursor-grabbing data-[lifted]:shadow-lg",
        className,
      )}
      style={{
        ...style,
        gridColumn: (cell % grid.columns) + 1,
        gridRow: Math.floor(cell / grid.columns) + 1,
        x,
        y,
        rotate,
        scale,
        zIndex: z,
        opacity: fade,
      }}
    >
      {children}
    </motion.div>
  );
}

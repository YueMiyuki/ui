"use client";

import { type AnimationPlaybackControls, animate, useReducedMotion } from "motion/react";
import {
  type ComponentProps,
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type ResizableDirection = "horizontal" | "vertical";

export interface ResizableGroupProps extends ComponentProps<"div"> {
  direction?: ResizableDirection;
  onLayout?: (sizes: number[]) => void;
  fine?: boolean | number;
  flick?: boolean;
}

export interface ResizablePanelProps extends ComponentProps<"div"> {
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  collapsible?: boolean;
  collapsedSize?: number;
  onCollapse?: () => void;
  onExpand?: () => void;
}

export interface ResizableHandleProps extends ComponentProps<"div"> {
  withGrip?: boolean;
}

interface Limit {
  min: number;
  max: number;
  collapsible: boolean;
  collapsed: number;
}

interface PanelSpec extends Limit {
  defaultSize?: number;
  onCollapse?: () => void;
  onExpand?: () => void;
}

interface Entry {
  kind: "panel" | "handle";
  el: HTMLDivElement;
  spec?: { current: PanelSpec };
}

interface Shape {
  panels: string[];
  limits: Limit[];
  handles: Record<string, number>;
}

interface Drag {
  index: number;
  id: number;
  el: HTMLDivElement;
  last: number;
  pos: number;
  base: number[];
  lim: Limit[];
  ahead: number;
  back: number;
  free: number;
  k: number;
  sign: number;
  t: number;
  log: number[];
  trail: number[];
  travel: number;
  moved: number;
}

interface GroupContextValue {
  direction: ResizableDirection;
  shape: Shape;
  sizes: Record<string, number> | null;
  register(id: string, entry: Entry): () => void;
  down(index: number, event: ReactPointerEvent<HTMLDivElement>): void;
  move(event: ReactPointerEvent<HTMLDivElement>): void;
  up(event: ReactPointerEvent<HTMLDivElement>): void;
  key(index: number, event: ReactKeyboardEvent<HTMLDivElement>): void;
}

const GroupContext = createContext<GroupContextValue | null>(null);

const EPS = 1e-6;
const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const PACE = 80;
const FLICK = 900;
const DOUBLE = 320;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function folded(size: number, l: Limit) {
  return l.collapsible && l.collapsed < l.min && size < l.min - EPS;
}

function side(n: number, index: number, before: boolean) {
  const out: number[] = [];
  if (before) for (let i = index; i >= 0; i--) out.push(i);
  else for (let i = index + 1; i < n; i++) out.push(i);
  return out;
}

function shrink(sizes: number[], order: number[], lim: Limit[], amount: number, collapse: boolean) {
  const out = sizes.slice();
  let rest = amount;
  let done = 0;
  for (const p of order) {
    if (rest <= EPS) break;
    const l = lim[p];
    if (folded(out[p], l)) continue;
    const take = Math.min(rest, Math.max(0, out[p] - l.min));
    out[p] -= take;
    rest -= take;
    done += take;
    if (rest > EPS && collapse && l.collapsible && l.collapsed < l.min) {
      const gap = out[p] - l.collapsed;
      if (rest < gap / 2) break;
      out[p] = l.collapsed;
      rest -= gap;
      done += gap;
    }
  }
  return { out, done };
}

function grow(sizes: number[], order: number[], lim: Limit[], amount: number, half: boolean) {
  const out = sizes.slice();
  let rest = amount;
  let done = 0;
  for (const p of order) {
    if (rest <= EPS) break;
    const l = lim[p];
    if (folded(out[p], l)) {
      const gap = l.min - out[p];
      if (rest < (half ? gap / 2 : EPS)) break;
      out[p] = l.min;
      rest -= gap;
      done += gap;
      if (rest <= EPS) break;
    }
    const add = Math.min(rest, Math.max(0, l.max - out[p]));
    out[p] += add;
    rest -= add;
    done += add;
  }
  return { out, done };
}

function resolve(base: number[], lim: Limit[], index: number, pos: number, snap: boolean) {
  if (Math.abs(pos) <= EPS) return base.slice();
  const ahead = pos > 0;
  const growing = side(base.length, index, ahead);
  const shrinking = side(base.length, index, !ahead);
  let amount = Math.abs(pos);
  let collapse = snap;
  for (let k = 0; k < 4; k++) {
    const s = shrink(base, shrinking, lim, amount, collapse);
    const g = grow(base, growing, lim, s.done, snap);
    if (Math.abs(g.done - s.done) <= 1e-4) {
      const out = base.slice();
      for (const p of shrinking) out[p] = s.out[p];
      for (const p of growing) out[p] = g.out[p];
      return out;
    }
    collapse = false;
    amount = g.done;
  }
  return base.slice();
}

function room(base: number[], lim: Limit[], order: number[], growing: boolean) {
  let total = 0;
  for (const p of order) {
    const l = lim[p];
    if (growing) total += Math.max(0, l.max - base[p]);
    else if (!folded(base[p], l))
      total += Math.max(0, base[p] - (l.collapsible && l.collapsed < l.min ? l.collapsed : Math.min(base[p], l.min)));
  }
  return total;
}

function pace(log: number[], t: number, d: number, dt: number) {
  const span = Math.min(Math.max(dt, 0), 20);
  log.push(t, d, span);
  while (log.length > 3 && log[0] < t - PACE) log.splice(0, 3);
  let dist = 0;
  let time = 0;
  for (let i = 0; i < log.length; i += 3) {
    dist += log[i + 1];
    time += log[i + 2];
  }
  const avg = time > 0 ? (dist * 1000) / time : 0;
  return Math.max(avg, (d * 1000) / Math.max(span, 8));
}

function heading(trail: number[], now: number) {
  const n = trail.length;
  if (n < 4 || now - trail[n - 2] > 50) return 0;
  let i = n - 2;
  while (i >= 2 && now - trail[i - 2] <= PACE) i -= 2;
  const dt = (trail[n - 2] - trail[i]) / 1000;
  if (dt <= 0) return 0;
  return (trail[n - 1] - trail[i + 1]) / dt;
}

function toLimit(spec: PanelSpec): Limit {
  const min = clamp(spec.min, 0, 100);
  return {
    min,
    max: clamp(spec.max, min, 100),
    collapsible: spec.collapsible,
    collapsed: clamp(spec.collapsed, 0, min),
  };
}

function initial(prev: (number | undefined)[], specs: PanelSpec[]) {
  const given = prev.map((v, i) => v ?? specs[i].defaultSize);
  const known = given.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const missing = given.filter((v) => v === undefined).length;
  const share = missing ? Math.max(0, 100 - known) / missing : 0;
  const raw = given.map((v) => Math.max(0, v ?? share));
  const total = raw.reduce((sum, v) => sum + v, 0);
  return total > 0 ? raw.map((v) => (v * 100) / total) : raw.map(() => 100 / Math.max(1, raw.length));
}

function same(a: number[], b: number[]) {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-4);
}

function assign<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

export function ResizableGroup({
  direction = "horizontal",
  onLayout,
  fine = true,
  flick = true,
  className,
  children,
  ref,
  ...props
}: ResizableGroupProps) {
  const root = useRef<HTMLDivElement | null>(null);
  const entries = useRef(new Map<string, Entry>());
  const [version, setVersion] = useState(0);
  const [shape, setShape] = useState<Shape>({ panels: [], limits: [], handles: {} });
  const [sizes, setSizes] = useState<Record<string, number> | null>(null);
  const order = useRef<string[]>([]);
  const live = useRef<number[]>([]);
  const committed = useRef<number[]>([]);
  const memory = useRef(new Map<string, number>());
  const drag = useRef<Drag | null>(null);
  const pending = useRef<number[] | null>(null);
  const frame = useRef(0);
  const glide = useRef<AnimationPlaybackControls | null>(null);
  const tap = useRef<{ t: number; index: number } | null>(null);
  const reduce = useReducedMotion();
  const lowest = fine === false ? 1 : fine === true ? 0.3 : clamp(fine, 0.05, 1);
  const opts = useRef({ direction, onLayout, lowest, flick, reduce });

  useLayoutEffect(() => {
    opts.current = { direction, onLayout, lowest, flick, reduce };
  });

  const setRoot = useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el;
      assign(ref, el);
    },
    [ref],
  );

  const register = useCallback((id: string, entry: Entry) => {
    entries.current.set(id, entry);
    setVersion((v) => v + 1);
    return () => {
      if (entries.current.get(id) === entry) entries.current.delete(id);
      setVersion((v) => v + 1);
    };
  }, []);

  const specs = useCallback(() => order.current.map((id) => entries.current.get(id)?.spec?.current as PanelSpec), []);

  const limits = useCallback(() => specs().map(toLimit), [specs]);

  const panelEls = useCallback(() => order.current.map((id) => entries.current.get(id)?.el as HTMLDivElement), []);

  const write = useCallback(
    (next: number[]) => {
      live.current = next;
      const els = panelEls();
      for (let i = 0; i < els.length; i++) if (els[i]) els[i].style.flexGrow = String(next[i]);
    },
    [panelEls],
  );

  const commit = useCallback(
    (next: number[]) => {
      const ids = order.current;
      const prev = committed.current;
      const all = specs();
      write(next);
      committed.current = next.slice();
      setSizes(Object.fromEntries(ids.map((id, i) => [id, next[i]])));
      ids.forEach((id, i) => {
        const spec = all[i];
        if (!spec || prev[i] === undefined) return;
        const l = toLimit(spec);
        const was = folded(prev[i], l);
        const now = folded(next[i], l);
        if (!was && now) {
          memory.current.set(id, Math.max(l.min, prev[i]));
          spec.onCollapse?.();
        } else if (was && !now) spec.onExpand?.();
      });
      if (!same(prev, next)) opts.current.onLayout?.(next.slice());
    },
    [specs, write],
  );

  const stop = useCallback(() => {
    if (!glide.current) return;
    glide.current.stop();
    glide.current = null;
    commit(live.current.slice());
  }, [commit]);

  const travel = useCallback(
    (from: number[], to: number[], index: number, speed: number) => {
      stop();
      if (same(from, to)) return;
      const el = root.current;
      if (opts.current.reduce || !el) {
        commit(to);
        return;
      }
      const span = opts.current.direction === "horizontal" ? el.offsetWidth : el.offsetHeight;
      let a = 0;
      let b = 0;
      for (let i = 0; i <= index; i++) {
        a += from[i];
        b += to[i];
      }
      const px = (Math.abs(b - a) * span) / 100;
      const controls = animate(0, 1, {
        ...SETTLE,
        velocity: px > 1 ? speed / px : 0,
        onUpdate: (t) => {
          const k = Math.min(1, Math.max(0, t));
          write(from.map((f, i) => f + (to[i] - f) * k));
        },
        onComplete: () => {
          if (glide.current !== controls) return;
          glide.current = null;
          commit(to);
        },
      });
      glide.current = controls;
    },
    [commit, stop, write],
  );

  const restore = useCallback((base: number[], lim: Limit[], index: number, p: number) => {
    const id = order.current[p];
    const spec = entries.current.get(id)?.spec?.current;
    const l = lim[p];
    const target = clamp(memory.current.get(id) ?? spec?.defaultSize ?? l.min, l.min, l.max);
    if (base[p] >= target - EPS) return null;
    return resolve(base, lim, index, (p <= index ? 1 : -1) * (target - base[p]), false);
  }, []);

  const fold = useCallback((base: number[], lim: Limit[], index: number, p: number) => {
    const l = lim[p];
    const gap = base[p] - l.collapsed;
    if (!l.collapsible || gap <= EPS) return null;
    const out = base.slice();
    out[p] = l.collapsed;
    const other = side(base.length, index, p > index);
    const g = grow(out, other, lim, gap, false);
    if (g.done < gap - 1e-4) return null;
    for (const q of other) out[q] = g.out[q];
    return out;
  }, []);

  const reset = useCallback(
    (index: number) => {
      const all = specs();
      const lim = all.map(toLimit);
      const base = live.current.slice();
      const a = all[index]?.defaultSize;
      const b = all[index + 1]?.defaultSize;
      if (a === undefined || b === undefined || a + b <= 0) return;
      const want = ((base[index] + base[index + 1]) * a) / (a + b);
      travel(base, resolve(base, lim, index, want - base[index], false), index, 0);
    },
    [specs, travel],
  );

  useLayoutEffect(() => {
    void version;
    const list = [...entries.current.entries()].filter(([, e]) => e.el.isConnected);
    list.sort(([, a], [, b]) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
    const panels: string[] = [];
    const handles: Record<string, number> = {};
    for (const [id, e] of list) {
      if (e.kind === "panel") panels.push(id);
      else handles[id] = panels.length - 1;
    }
    const all = panels.map((id) => entries.current.get(id)?.spec?.current as PanelSpec);
    const lim = all.map(toLimit);
    const prevIds = order.current;
    const prev = panels.map((id) => {
      const at = prevIds.indexOf(id);
      return at >= 0 ? committed.current[at] : undefined;
    });
    order.current = panels;
    setShape((s) => {
      const keep =
        s.panels.length === panels.length &&
        s.panels.every((id, i) => id === panels[i]) &&
        Object.keys(handles).length === Object.keys(s.handles).length &&
        Object.entries(handles).every(([id, i]) => s.handles[id] === i) &&
        s.limits.every(
          (l, i) =>
            l.min === lim[i].min &&
            l.max === lim[i].max &&
            l.collapsible === lim[i].collapsible &&
            l.collapsed === lim[i].collapsed,
        );
      return keep ? s : { panels, limits: lim, handles };
    });
    if (prevIds.length === panels.length && prevIds.every((id, i) => id === panels[i])) return;
    const next = initial(prev, all);
    committed.current = next.slice();
    write(next);
    setSizes(Object.fromEntries(panels.map((id, i) => [id, next[i]])));
  }, [version, write]);

  useLayoutEffect(
    () => () => {
      glide.current?.stop();
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const flush = useCallback(() => {
    frame.current = 0;
    if (pending.current) write(pending.current);
    pending.current = null;
  }, [write]);

  const down = useCallback(
    (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
      const el = root.current;
      const n = order.current.length;
      if (!el || index < 0 || index >= n - 1 || drag.current) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const handle = event.currentTarget;
      handle.setPointerCapture(event.pointerId);
      stop();
      const horizontal = opts.current.direction === "horizontal";
      const rect = el.getBoundingClientRect();
      const span = horizontal ? el.offsetWidth : el.offsetHeight;
      const k = (horizontal ? rect.width : rect.height) / Math.max(1, span);
      const free = panelEls().reduce((sum, p) => sum + (horizontal ? p.offsetWidth : p.offsetHeight), 0);
      if (free <= 0) return;
      const base = live.current.slice();
      const lim = limits();
      const before = side(n, index, true);
      const after = side(n, index, false);
      drag.current = {
        index,
        id: event.pointerId,
        el: handle,
        last: horizontal ? event.clientX : event.clientY,
        pos: 0,
        base,
        lim,
        ahead: Math.min(room(base, lim, before, true), room(base, lim, after, false)),
        back: Math.min(room(base, lim, after, true), room(base, lim, before, false)),
        free,
        k,
        sign: horizontal && getComputedStyle(el).direction === "rtl" ? -1 : 1,
        t: event.timeStamp,
        log: [],
        trail: [event.timeStamp, 0],
        travel: 0,
        moved: 0,
      };
      handle.setAttribute("data-dragging", "");
    },
    [limits, panelEls, stop],
  );

  const move = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== event.pointerId) return;
      const horizontal = opts.current.direction === "horizontal";
      const here = horizontal ? event.clientX : event.clientY;
      const step = ((here - d.last) / d.k) * d.sign;
      d.last = here;
      if (!step) return;
      d.moved += Math.abs(step);
      d.travel += step;
      d.trail.push(event.timeStamp, d.travel);
      if (d.trail.length > 32) d.trail.splice(0, 2);
      const speed = pace(d.log, event.timeStamp, Math.abs(step), event.timeStamp - d.t);
      d.t = event.timeStamp;
      const lowest = opts.current.lowest;
      const gain = lowest < 1 ? pointerGain(speed, lowest) : 1;
      d.pos = clamp(d.pos + (step / d.free) * 100 * gain, -d.back, d.ahead);
      pending.current = resolve(d.base, d.lim, d.index, d.pos, true);
      if (!frame.current) frame.current = requestAnimationFrame(flush);
    },
    [flush],
  );

  const up = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== event.pointerId) return;
      drag.current = null;
      d.el.removeAttribute("data-dragging");
      if (d.el.hasPointerCapture(event.pointerId)) d.el.releasePointerCapture(event.pointerId);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      if (event.type === "pointercancel") {
        pending.current = null;
        write(d.base);
        return;
      }
      if (pending.current) write(pending.current);
      pending.current = null;
      const now = live.current.slice();
      if (d.moved < 3) {
        const last = tap.current;
        if (last && last.index === d.index && event.timeStamp - last.t < DOUBLE) {
          tap.current = null;
          reset(d.index);
          return;
        }
        tap.current = { t: event.timeStamp, index: d.index };
      } else tap.current = null;
      const v = heading(d.trail, event.timeStamp);
      if (opts.current.flick && Math.abs(v) > FLICK) {
        const away = v > 0 ? d.index : d.index + 1;
        const toward = v > 0 ? d.index + 1 : d.index;
        let target: number[] | null = null;
        if (folded(d.base[away], d.lim[away])) target = restore(now, d.lim, d.index, away);
        else if (d.lim[toward].collapsible && !folded(now[toward], d.lim[toward]))
          target = fold(now, d.lim, d.index, toward);
        if (target) {
          travel(now, target, d.index, Math.abs(v));
          return;
        }
      }
      commit(now);
    },
    [commit, fold, reset, restore, travel, write],
  );

  const key = useCallback(
    (index: number, event: ReactKeyboardEvent<HTMLDivElement>) => {
      const el = root.current;
      const n = order.current.length;
      if (!el || index < 0 || index >= n - 1 || drag.current) return;
      const horizontal = opts.current.direction === "horizontal";
      const flip = horizontal && getComputedStyle(el).direction === "rtl" ? -1 : 1;
      const step = event.shiftKey ? 10 : 2;
      const lim = limits();
      let delta = 0;
      if (horizontal && event.key === "ArrowLeft") delta = -step * flip;
      else if (horizontal && event.key === "ArrowRight") delta = step * flip;
      else if (!horizontal && event.key === "ArrowUp") delta = -step;
      else if (!horizontal && event.key === "ArrowDown") delta = step;
      if (delta) {
        event.preventDefault();
        stop();
        const base = live.current.slice();
        commit(resolve(base, lim, index, delta, false));
        return;
      }
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        stop();
        const base = live.current.slice();
        travel(base, resolve(base, lim, index, event.key === "Home" ? -100 : 100, false), index, 0);
        return;
      }
      if (event.key === "Enter") {
        const p = lim[index].collapsible ? index : lim[index + 1].collapsible ? index + 1 : -1;
        if (p < 0) return;
        event.preventDefault();
        stop();
        const base = live.current.slice();
        const target = folded(base[p], lim[p]) ? restore(base, lim, index, p) : fold(base, lim, index, p);
        if (target) travel(base, target, index, 0);
      }
    },
    [commit, fold, limits, restore, stop, travel],
  );

  const value = useMemo<GroupContextValue>(
    () => ({ direction, shape, sizes, register, down, move, up, key }),
    [direction, shape, sizes, register, down, move, up, key],
  );

  return (
    <div
      ref={setRoot}
      data-slot="resizable-group"
      data-direction={direction}
      {...props}
      className={cn("flex size-full", direction === "vertical" ? "flex-col" : "flex-row", className)}
    >
      <GroupContext value={value}>{children}</GroupContext>
    </div>
  );
}

function useGroup(name: string) {
  const group = useContext(GroupContext);
  if (!group) throw new Error(`${name} must be placed inside a ResizableGroup.`);
  return group;
}

export function ResizablePanel({
  defaultSize,
  minSize = 10,
  maxSize = 100,
  collapsible = false,
  collapsedSize = 0,
  onCollapse,
  onExpand,
  id: ownId,
  className,
  style,
  ref,
  children,
  ...props
}: ResizablePanelProps) {
  const group = useGroup("ResizablePanel");
  const autoId = useId();
  const id = ownId ?? autoId;
  const el = useRef<HTMLDivElement | null>(null);
  const spec = useRef<PanelSpec>({
    min: minSize,
    max: maxSize,
    collapsible,
    collapsed: collapsedSize,
    defaultSize,
    onCollapse,
    onExpand,
  });
  const { register } = group;

  useLayoutEffect(() => {
    spec.current = {
      min: minSize,
      max: maxSize,
      collapsible,
      collapsed: collapsedSize,
      defaultSize,
      onCollapse,
      onExpand,
    };
  });

  useLayoutEffect(() => {
    void minSize;
    void maxSize;
    void collapsible;
    void collapsedSize;
    const node = el.current;
    if (!node) return;
    return register(id, { kind: "panel", el: node, spec });
  }, [id, register, minSize, maxSize, collapsible, collapsedSize]);

  const setEl = useCallback(
    (node: HTMLDivElement | null) => {
      el.current = node;
      assign(ref, node);
    },
    [ref],
  );

  const size = group.sizes?.[id] ?? defaultSize;
  const limit = toLimit({ min: minSize, max: maxSize, collapsible, collapsed: collapsedSize });
  const collapsed = size !== undefined && folded(size, limit);

  return (
    <div
      ref={setEl}
      id={id}
      data-slot="resizable-panel"
      data-collapsed={collapsed || undefined}
      inert={collapsed && limit.collapsed === 0 ? true : undefined}
      {...props}
      style={{ flexGrow: size ?? 1, flexShrink: 1, flexBasis: 0, ...style }}
      className={cn("relative min-h-0 min-w-0 overflow-clip", className)}
    >
      {children}
    </div>
  );
}

export function ResizableHandle({
  withGrip = false,
  className,
  ref,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onKeyDown,
  ...props
}: ResizableHandleProps) {
  const group = useGroup("ResizableHandle");
  const id = useId();
  const el = useRef<HTMLDivElement | null>(null);
  const { register, shape, sizes, direction } = group;

  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    return register(id, { kind: "handle", el: node });
  }, [id, register]);

  const setEl = useCallback(
    (node: HTMLDivElement | null) => {
      el.current = node;
      assign(ref, node);
    },
    [ref],
  );

  const index = shape.handles[id] ?? -1;
  const valid = index >= 0 && index < shape.panels.length - 1;
  const horizontal = direction === "horizontal";
  const beforeId = valid ? shape.panels[index] : undefined;
  const afterId = valid ? shape.panels[index + 1] : undefined;
  const lb = valid ? shape.limits[index] : undefined;
  const la = valid ? shape.limits[index + 1] : undefined;
  const now = beforeId && sizes ? sizes[beforeId] : undefined;
  const after = afterId && sizes ? sizes[afterId] : undefined;
  const shut =
    lb && now !== undefined && folded(now, lb)
      ? lb.collapsed === 0
        ? "before"
        : "rail"
      : la && after !== undefined && folded(after, la)
        ? la.collapsed === 0
          ? "after"
          : "rail"
        : undefined;

  return (
    <div
      ref={setEl}
      role="separator"
      tabIndex={valid ? 0 : -1}
      aria-orientation={horizontal ? "vertical" : "horizontal"}
      aria-valuenow={now !== undefined ? Math.round(now) : undefined}
      aria-valuemin={lb ? Math.round(lb.collapsible ? lb.collapsed : lb.min) : undefined}
      aria-valuemax={lb ? Math.round(lb.max) : undefined}
      aria-controls={beforeId}
      aria-label="Resize"
      data-slot="resizable-handle"
      data-direction={direction}
      data-collapsed={shut}
      {...props}
      className={cn(
        "group/handle relative z-10 shrink-0 touch-none outline-none select-none",
        horizontal ? "w-px cursor-col-resize self-stretch" : "h-px cursor-row-resize",
        className,
      )}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!event.defaultPrevented) group.down(index, event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        group.move(event);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        group.up(event);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        group.up(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented) group.key(index, event);
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute",
          horizontal
            ? cn(
                "inset-y-0 pointer-coarse:-inset-x-2.5",
                shut === "before" ? "start-0 -end-2.5" : shut === "after" ? "-start-2.5 end-0" : "-inset-x-[3.5px]",
              )
            : cn(
                "inset-x-0 pointer-coarse:-inset-y-2.5",
                shut === "before" ? "top-0 -bottom-2.5" : shut === "after" ? "-top-2.5 bottom-0" : "-inset-y-[3.5px]",
              ),
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute bg-border transition-[background-color,width,height,margin] duration-150 ease-settle",
          "group-hover/handle:bg-brand group-focus-visible/handle:bg-brand group-data-[dragging]/handle:bg-brand",
          horizontal
            ? "inset-y-0 left-1/2 -ml-[0.5px] w-px group-hover/handle:-ml-px group-hover/handle:w-0.5 group-focus-visible/handle:-ml-px group-focus-visible/handle:w-0.5 group-data-[dragging]/handle:-ml-px group-data-[dragging]/handle:w-0.5"
            : "inset-x-0 top-1/2 -mt-[0.5px] h-px group-hover/handle:-mt-px group-hover/handle:h-0.5 group-focus-visible/handle:-mt-px group-focus-visible/handle:h-0.5 group-data-[dragging]/handle:-mt-px group-data-[dragging]/handle:h-0.5",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1/2 left-1/2 rounded-full ring-2 ring-card",
          "transition-[opacity,scale,background-color,translate,box-shadow] duration-200 ease-settle",
          "group-hover/handle:scale-100 group-hover/handle:bg-brand group-hover/handle:opacity-100",
          "group-data-[dragging]/handle:scale-100 group-data-[dragging]/handle:bg-brand group-data-[dragging]/handle:opacity-100",
          "group-focus-visible/handle:scale-100 group-focus-visible/handle:bg-brand group-focus-visible/handle:opacity-100 group-focus-visible/handle:ring-[3px] group-focus-visible/handle:ring-ring",
          horizontal ? "-mt-3 -ml-[3px] h-6 w-1.5" : "-mt-[3px] -ml-3 h-1.5 w-6",
          withGrip || shut ? "scale-100 bg-border-strong opacity-100" : "bg-brand opacity-0",
          !withGrip && !shut && (horizontal ? "scale-y-50" : "scale-x-50"),
          shut === "before" && (horizontal ? "translate-x-[5px] rtl:-translate-x-[5px]" : "translate-y-[5px]"),
          shut === "after" && (horizontal ? "-translate-x-[5px] rtl:translate-x-[5px]" : "-translate-y-[5px]"),
        )}
      />
    </div>
  );
}

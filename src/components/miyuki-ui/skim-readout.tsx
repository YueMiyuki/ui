"use client";

import { useReducedMotion } from "motion/react";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  type PointerMotion,
  usePointerIntent,
  usePointerLanding,
  usePointerMotion,
} from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface SkimBrief {
  name: ReactNode;
  figure: ReactNode;
}

interface Entry {
  brief: SkimBrief;
  detail: ReactNode;
}

type Mode = "off" | "tag" | "card";

const TAG = 28;
const GAP = 14;
const BESIDE = 10;
const FAST = 300;
const PARTING = 220;
const RETURN = 240;
const LINGER = 200;
const FOLLOW = { k: 1400, c: 75 };
const SETTLE = { k: 420, c: 34 };

interface Axis {
  v: number;
  to: number;
  dv: number;
}

interface Readout {
  items: Map<Element, RefObject<Entry>>;
  root: HTMLDivElement | null;
  box: HTMLDivElement | null;
  show: ((el: Element | null, sync: boolean) => void) | null;
  mode: Mode;
  subject: Element | null;
  aimed: Element | null;
  landed: Element | null;
  held: Element | null;
  rest: Element | null;
  back: number;
  collapsed: boolean;
  pointer: boolean;
  px: number;
  py: number;
  pace: number;
  at: number;
  offAt: number;
  linger: number;
  raf: number;
  last: number;
  reduce: boolean;
  jump: boolean;
  pending: boolean;
  parting: number;
  side: number;
  pinned: boolean;
  ox: number;
  oy: number;
  cardWidth: number;
  briefW: number;
  detailH: number;
  spring: typeof FOLLOW;
  axes: { x: Axis; y: Axis; w: Axis; h: Axis };
}

const ReadoutContext = createContext<Readout | null>(null);

function axis(): Axis {
  return { v: 0, to: 0, dv: 0 };
}

function createReadout(): Readout {
  return {
    items: new Map(),
    root: null,
    box: null,
    show: null,
    mode: "off",
    subject: null,
    aimed: null,
    landed: null,
    held: null,
    rest: null,
    back: 0,
    collapsed: false,
    pointer: false,
    px: 0,
    py: 0,
    pace: 0,
    at: 0,
    offAt: Number.NEGATIVE_INFINITY,
    linger: 0,
    raf: 0,
    last: 0,
    reduce: false,
    jump: false,
    pending: false,
    parting: 0,
    side: 1,
    pinned: true,
    ox: 0,
    oy: 0,
    cardWidth: 240,
    briefW: 0,
    detailH: 0,
    spring: FOLLOW,
    axes: { x: axis(), y: axis(), w: axis(), h: axis() },
  };
}

function frame(r: Readout) {
  const root = r.root;
  if (!root) return null;
  const box = root.getBoundingClientRect();
  const k = root.offsetWidth ? box.width / root.offsetWidth : 1;
  return { box, k, width: root.clientWidth, height: root.clientHeight, left: root.clientLeft, top: root.clientTop };
}

function paint(r: Readout) {
  const el = r.box;
  if (!el) return;
  const { x, y, w, h } = r.axes;
  el.style.transform = `translate3d(${(x.v + r.ox).toFixed(2)}px, ${(y.v + r.oy).toFixed(2)}px, 0)`;
  el.style.width = `${Math.max(0, w.v).toFixed(2)}px`;
  el.style.height = `${Math.max(TAG, h.v).toFixed(2)}px`;
  el.style.borderRadius = `${Math.min(14, 8 + Math.max(0, h.v - TAG) * 0.12).toFixed(2)}px`;
}

function step(r: Readout, now: number) {
  r.raf = 0;
  const dt = Math.min(Math.max(now - r.last, 0), 34) / 1000;
  r.last = now;
  const { k, c } = r.spring;
  let moving = false;
  for (const a of Object.values(r.axes)) {
    let t = dt;
    while (t > 0) {
      const h = Math.min(t, 0.004);
      a.dv += (-k * (a.v - a.to) - c * a.dv) * h;
      a.v += a.dv * h;
      t -= h;
    }
    if (Math.abs(a.v - a.to) < 0.05 && Math.abs(a.dv) < 0.5) {
      a.v = a.to;
      a.dv = 0;
    } else moving = true;
  }
  paint(r);
  if (moving) r.raf = requestAnimationFrame((t) => step(r, t));
}

function rebase(r: Readout, ox: number, oy: number, pinned: boolean) {
  r.axes.x.v += r.ox - ox;
  r.axes.y.v += r.oy - oy;
  r.ox = ox;
  r.oy = oy;
  r.pinned = pinned;
}

function aimAt(r: Readout) {
  const f = frame(r);
  if (!f || r.mode === "off" || r.pending) return;
  const { x, y, w, h } = r.axes;
  if (r.mode === "tag") {
    w.to = r.briefW;
    h.to = TAG;
    const px = (r.px - f.box.left) / f.k - f.left;
    const py = (r.py - f.box.top) / f.k - f.top;
    if (r.pinned) rebase(r, px, py, false);
    r.ox = px;
    r.oy = py;
    x.to = px + GAP + w.to > f.width ? -GAP - w.to : GAP;
    y.to = py + GAP + h.to > f.height ? -GAP - h.to : GAP;
  } else {
    if (!r.pinned) rebase(r, 0, 0, true);
    w.to = r.cardWidth;
    h.to = TAG + r.detailH;
    const s = r.subject?.getBoundingClientRect();
    if (!s) return;
    const left = (s.left - f.box.left) / f.k - f.left;
    const right = (s.right - f.box.left) / f.k - f.left;
    const top = (s.top - f.box.top) / f.k - f.top;
    const bottom = (s.bottom - f.box.top) / f.k - f.top;
    const room = [f.width - right - BESIDE, left - BESIDE];
    const first = r.side < 0 ? 1 : 0;
    const pick = room[first] >= w.to ? first : room[1 - first] >= w.to ? 1 - first : -1;
    if (pick >= 0) {
      r.side = pick === 0 ? 1 : -1;
      x.to = pick === 0 ? right + BESIDE : left - BESIDE - w.to;
      y.to = Math.max(0, Math.min(top, f.height - h.to));
    } else {
      x.to = Math.max(0, Math.min(left, f.width - w.to));
      const below = f.height - bottom - BESIDE >= h.to;
      const above = top - BESIDE >= h.to;
      y.to = below ? bottom + BESIDE : above ? top - BESIDE - h.to : Math.max(0, Math.min(top, f.height - h.to));
    }
  }
  if (r.jump || r.reduce) {
    r.jump = false;
    for (const a of Object.values(r.axes)) {
      a.v = a.to;
      a.dv = 0;
    }
    if (r.raf) cancelAnimationFrame(r.raf);
    r.raf = 0;
  } else if (!r.raf) {
    r.last = performance.now();
    r.raf = requestAnimationFrame((t) => step(r, t));
  }
  paint(r);
}

function mark(el: Element | null, value: string | null) {
  if (!el) return;
  if (value) el.setAttribute("data-skim", value);
  else el.removeAttribute("data-skim");
}

function decide(r: Readout, sync = true) {
  let mode: Mode = "off";
  let subject: Element | null = null;
  if (r.held) {
    mode = "card";
    subject = r.held;
  } else if (r.landed && !r.collapsed && r.pointer) {
    mode = "card";
    subject = r.landed;
  } else if (r.aimed && r.pointer) {
    mode = "tag";
    subject = r.aimed;
  } else if (r.rest && !r.pointer && r.rest.isConnected) {
    const idle = r.mode === "off" ? performance.now() - r.offAt : 0;
    if ((r.mode === "card" && r.subject === r.rest) || idle >= RETURN) {
      mode = "card";
      subject = r.rest;
    } else if (!r.back) {
      r.back = window.setTimeout(
        () => {
          r.back = 0;
          decide(r);
        },
        Math.max(16, RETURN - idle),
      );
    }
  } else if (r.mode === "tag" && r.pointer) {
    if (!r.linger)
      r.linger = window.setTimeout(() => {
        r.linger = 0;
        decide(r);
      }, LINGER);
    return;
  }
  window.clearTimeout(r.linger);
  r.linger = 0;
  if (mode === "off" && r.mode === "off") return;
  if (mode === r.mode && subject === r.subject) return;
  if (r.mode === "off" && performance.now() - r.offAt > 160) r.jump = true;
  if (r.subject !== subject || mode === "off") mark(r.subject, null);
  r.mode = mode;
  if (mode !== "card") r.side = 1;
  r.box?.setAttribute("data-state", mode);
  if (mode === "off") {
    r.offAt = performance.now();
    return;
  }
  mark(subject, mode === "card" ? "open" : "aim");
  r.spring = mode === "card" ? SETTLE : FOLLOW;
  if (subject !== r.subject) {
    r.subject = subject;
    r.pending = !!r.show;
    r.show?.(subject, sync);
    return;
  }
  aimAt(r);
}

export interface SkimReadoutProps extends ComponentProps<"div"> {
  cardWidth?: number;
  defaultTarget?: number;
  disabled?: boolean;
}

function part(r: Readout, el: Element | null) {
  if (r.landed !== el) return;
  window.clearTimeout(r.parting);
  const gone = () => {
    r.parting = 0;
    if (r.landed !== el) return;
    r.landed = null;
    decide(r);
  };
  if (r.mode === "card" && !r.held && !r.collapsed && r.pointer) r.parting = window.setTimeout(gone, PARTING);
  else queueMicrotask(gone);
}

function land(r: Readout, el: Element | null) {
  window.clearTimeout(r.parting);
  r.parting = 0;
  r.landed = el;
  r.collapsed = r.pace > FAST;
  decide(r);
}

export function SkimReadout({
  cardWidth = 240,
  defaultTarget,
  disabled = false,
  ref,
  className,
  children,
  onKeyDown,
  ...props
}: SkimReadoutProps) {
  const [readout] = useState(createReadout);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    readout.reduce = reduce;
    if (readout.cardWidth === cardWidth) return;
    readout.cardWidth = cardWidth;
    readout.show?.(readout.subject, false);
  });

  useEffect(() => {
    if (!disabled) return;
    readout.aimed = null;
    readout.landed = null;
    readout.held = null;
    decide(readout, false);
  }, [disabled, readout]);

  useEffect(() => {
    const root = rootRef.current;
    if (disabled || defaultTarget === undefined || !root) return;
    readout.rest = root.querySelectorAll("[data-skim-target]")[defaultTarget] ?? null;
    if (readout.mode === "off") readout.offAt = Number.NEGATIVE_INFINITY;
    decide(readout, false);
    return () => {
      readout.rest = null;
      window.clearTimeout(readout.back);
      readout.back = 0;
      decide(readout, false);
    };
  }, [defaultTarget, disabled, readout]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const sizes = new ResizeObserver(() => {
      if (readout.mode === "card") aimAt(readout);
    });
    sizes.observe(root);
    return () => sizes.disconnect();
  }, [readout]);

  useEffect(
    () => () => {
      window.clearTimeout(readout.linger);
      window.clearTimeout(readout.back);
      window.clearTimeout(readout.parting);
      if (readout.raf) cancelAnimationFrame(readout.raf);
      readout.raf = 0;
    },
    [readout],
  );

  usePointerIntent({
    root: rootRef,
    selector: "[data-skim-target]",
    disabled,
    onAim(el) {
      readout.aimed = el;
      decide(readout);
    },
    onAimEnd(el) {
      if (readout.aimed !== el) return;
      readout.aimed = null;
      decide(readout);
    },
    onIntent(el, { source }) {
      if (source !== "focus" && source !== "touch") return;
      readout.held = el;
      decide(readout);
    },
    onIntentEnd(el) {
      if (readout.held !== el) return;
      readout.held = null;
      decide(readout);
    },
  });

  usePointerMotion({
    disabled,
    onMove(m: PointerMotion) {
      const r = readout;
      const now = performance.now();
      r.pace += (m.speed - r.pace) * (1 - Math.exp(-Math.min(now - r.at, 100) / 30));
      r.at = now;
      r.px = m.x;
      r.py = m.y;
      const b = r.root?.getBoundingClientRect();
      const inside = !!b && m.x >= b.left && m.x <= b.right && m.y >= b.top && m.y <= b.bottom;
      if (inside !== r.pointer) {
        r.pointer = inside;
        decide(r);
      }
      if (r.landed && !r.collapsed && !r.held && r.pace > FAST) {
        r.collapsed = true;
        decide(r);
      }
      if (r.mode === "tag") aimAt(r);
    },
    onRest(m: PointerMotion) {
      readout.pace = 0;
      readout.px = m.x;
      readout.py = m.y;
    },
    onLeave() {
      readout.pointer = false;
      readout.pace = 0;
      decide(readout);
    },
  });

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      readout.root = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref, readout],
  );

  return (
    <ReadoutContext value={readout}>
      <div
        ref={setRef}
        className={cn("relative", className)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key !== "Escape" || readout.mode !== "card") return;
          readout.held = null;
          readout.collapsed = true;
          decide(readout);
        }}
        {...props}
      >
        {children}
        <SkimCard readout={readout} />
      </div>
    </ReadoutContext>
  );
}

function SkimCard({ readout }: { readout: Readout }) {
  const [view, setView] = useState<{ subject: Element | null }>({ subject: null });
  const boxRef = useRef<HTMLDivElement>(null);
  const briefRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    readout.box = boxRef.current;
    readout.show = (subject, sync) => {
      if (sync) flushSync(() => setView({ subject }));
      else setView({ subject });
    };
    return () => {
      readout.show = null;
      readout.box = null;
    };
  }, [readout]);

  useLayoutEffect(() => {
    readout.pending = false;
    if (!view.subject) return;
    readout.briefW = briefRef.current?.offsetWidth ?? 0;
    readout.detailH = detailRef.current?.offsetHeight ?? 0;
    aimAt(readout);
  }, [view, readout]);

  const entry = view.subject ? readout.items.get(view.subject)?.current : undefined;
  const brief = entry?.brief;

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      data-state="off"
      className="group pointer-events-none absolute top-0 left-0 z-20 h-7 overflow-hidden rounded-lg bg-primary text-primary-foreground opacity-0 shadow-lg transition-opacity duration-100 ease-out data-[state=card]:opacity-100 data-[state=tag]:opacity-100 data-[state=card]:duration-150 data-[state=tag]:duration-150"
    >
      <div className="absolute inset-x-0 top-0 flex h-7 items-center justify-between gap-3 whitespace-nowrap px-2.5 text-[13px] leading-none">
        <span className="font-medium opacity-75 transition-opacity duration-150 group-data-[state=card]:opacity-100">
          {brief?.name}
        </span>
        <span className="font-semibold tabular-nums">{brief?.figure}</span>
      </div>
      <div
        ref={briefRef}
        className="invisible absolute top-0 left-0 flex h-7 w-max items-center gap-3 whitespace-nowrap px-2.5 font-medium text-[13px] leading-none"
      >
        <span>{brief?.name}</span>
        <span className="font-semibold tabular-nums">{brief?.figure}</span>
      </div>
      <div
        ref={detailRef}
        style={{ width: readout.cardWidth }}
        className="absolute top-7 left-0 px-2.5 pt-1 pb-3 opacity-0 transition-opacity duration-75 group-data-[state=card]:opacity-100 group-data-[state=card]:delay-75 group-data-[state=card]:duration-200"
      >
        {entry?.detail}
      </div>
    </div>
  );
}

export interface SkimTargetProps extends ComponentProps<"div"> {
  brief: SkimBrief;
  detail: ReactNode;
}

export function SkimTarget({ brief, detail, ref, className, tabIndex = 0, children, ...props }: SkimTargetProps) {
  const readout = useContext(ReadoutContext);
  const own = useRef<HTMLDivElement | null>(null);
  const entry = useRef<Entry>({ brief, detail });
  const id = useId();

  useEffect(() => {
    entry.current = { brief, detail };
    if (readout?.subject && readout.subject === own.current) readout.show?.(readout.subject, false);
  });

  useEffect(() => {
    const el = own.current;
    if (!readout || !el) return;
    readout.items.set(el, entry);
    return () => {
      readout.items.delete(el);
      if (readout.aimed === el) readout.aimed = null;
      if (readout.landed === el) readout.landed = null;
      if (readout.held === el) readout.held = null;
      decide(readout, false);
    };
  }, [readout]);

  usePointerLanding(own, {
    disabled: !readout,
    onLand() {
      if (readout) land(readout, own.current);
    },
    onLeave() {
      if (readout) part(readout, own.current);
    },
  });

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      own.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <div
      ref={setRef}
      role="group"
      tabIndex={tabIndex}
      aria-labelledby={`${id}-brief`}
      aria-describedby={`${id}-detail`}
      data-skim-target=""
      className={cn("outline-none focus-visible:ring-[3px] focus-visible:ring-ring", className)}
      {...props}
    >
      {children}
      <span id={`${id}-brief`} hidden>
        {brief.name}, {brief.figure}
      </span>
      <span id={`${id}-detail`} hidden>
        {detail}
      </span>
    </div>
  );
}

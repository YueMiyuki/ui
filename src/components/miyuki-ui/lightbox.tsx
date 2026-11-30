"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";
import {
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Modal as AriaModal,
  composeRenderProps,
  Dialog,
  ModalOverlay,
} from "react-aria-components";
import { CloseButton } from "@/components/miyuki-ui/close-button";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { MorphIcon } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export interface LightboxImage {
  src: string;
  alt: string;
  caption?: ReactNode;
}

export interface LightboxLabels {
  dialog: string;
  close: string;
  previous: string;
  next: string;
  zoomIn: string;
  zoomOut: string;
  counter: (index: number, total: number) => string;
  picture: (index: number, total: number) => string;
}

export interface LightboxProps {
  images: LightboxImage[];
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  thumbnails?: boolean;
  loop?: boolean;
  labels?: Partial<LightboxLabels>;
  className?: string;
  children?: ReactNode;
}

export interface LightboxThumbProps extends Omit<AriaButtonProps, "children"> {
  index: number;
  ref?: Ref<HTMLButtonElement>;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const RADIUS = 8;
const ZOOM = 2;

const defaults: LightboxLabels = {
  dialog: "Picture viewer",
  close: "Close",
  previous: "Previous picture",
  next: "Next picture",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  counter: (index, total) => `${index} / ${total}`,
  picture: (index, total) => `Picture ${index} of ${total}`,
};

const lens = [
  "M10.5 4C14.09 4 17 6.91 17 10.5C17 14.09 14.09 17 10.5 17C6.91 17 4 14.09 4 10.5C4 6.91 6.91 4 10.5 4Z",
  "M15.25 15.25L20 20",
];

const zoomShapes = {
  in: [...lens, "M7.75 10.5L13.25 10.5M10.5 7.75L10.5 13.25"],
  out: [...lens, "M7.75 10.5L13.25 10.5M10.5 10.5L10.5 10.5"],
};

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Origin extends Box {
  r: number;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  mode: "none" | "swipe" | "pan";
  moved: boolean;
  picture: boolean;
  slide: number;
  panX: number;
  panY: number;
  samples: { x: number; y: number; t: number }[];
}

type Part = "slot" | "zoom" | "fly" | "img" | "caption";

interface Shared {
  images: LightboxImage[];
  hidden: number | null;
  show: (index: number) => void;
  register: (index: number, el: HTMLElement | null) => void;
}

const LightboxContext = createContext<Shared | null>(null);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rubber = (v: number, lo: number, hi: number) =>
  v < lo ? lo - (lo - v) * 0.35 : v > hi ? hi + (v - hi) * 0.35 : v;

function span(c: number, half: number, lo: number, hi: number): [number, number] {
  return half * 2 >= hi - lo ? [hi - half - c, lo + half - c] : [lo + half - c, hi - half - c];
}

function speed(samples: Drag["samples"]) {
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last.t - s.t <= 100) ?? last;
  const dt = last.t - first.t;
  return dt > 0 ? { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt } : { x: 0, y: 0 };
}

export function LightboxThumb({ index, className, style, onPress, ref, ...props }: LightboxThumbProps) {
  const shared = useContext(LightboxContext);
  const own = useRef<HTMLButtonElement | null>(null);
  const register = shared?.register;
  const image = shared?.images[index];
  const hidden = shared?.hidden === index;

  useEffect(() => {
    if (!register) return;
    register(index, own.current);
    return () => register(index, null);
  }, [register, index]);

  return (
    <AriaButton
      {...props}
      ref={(node) => {
        own.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      aria-haspopup="dialog"
      onPress={(e) => {
        onPress?.(e);
        shared?.show(index);
      }}
      style={composeRenderProps(style, (s) => (hidden ? { ...s, opacity: 0 } : s))}
      className={composeRenderProps(className, (cls) =>
        cn(
          "relative block cursor-zoom-in overflow-hidden rounded-lg bg-muted outline-none",
          "focus-visible:ring-[3px] focus-visible:ring-ring data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          cls,
        ),
      )}
    >
      {image ? (
        <img src={image.src} alt={image.alt} draggable={false} className="pointer-events-none size-full object-cover" />
      ) : null}
    </AriaButton>
  );
}

export function Lightbox({
  images,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  thumbnails = false,
  loop = false,
  labels,
  className,
  children,
}: LightboxProps) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const [ownIndex, setOwnIndex] = useState(defaultIndex);
  const [hidden, setHidden] = useState<number | null>(null);
  const thumbs = useRef(new Map<number, HTMLElement>());
  const exit = useRef<(() => Promise<void>) | null>(null);
  const count = images.length;
  const open = (openProp ?? ownOpen) && count > 0;
  const index = clamp(Math.round(indexProp ?? ownIndex), 0, Math.max(0, count - 1));
  const text = { ...defaults, ...labels };

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  const setIndex = (next: number) => {
    if (indexProp === undefined) setOwnIndex(next);
    onIndexChange?.(next);
  };

  const register = useCallback((i: number, el: HTMLElement | null) => {
    if (el) thumbs.current.set(i, el);
    else thumbs.current.delete(i);
  }, []);

  const shared: Shared = {
    images,
    hidden,
    register,
    show: (i) => {
      setIndex(i);
      setOpen(true);
    },
  };

  return (
    <LightboxContext value={shared}>
      {children}
      <ModalOverlay
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) setOpen(false);
        }}
        isDismissable={false}
        onExit={() => exit.current?.()}
        className={cn("dark fixed inset-0 z-50 text-foreground outline-none", className)}
      >
        <LightboxView
          images={images}
          index={index}
          loop={loop}
          thumbnails={thumbnails}
          labels={text}
          onIndex={setIndex}
          onClose={() => setOpen(false)}
          thumbOf={(i) => thumbs.current.get(i)}
          onHide={setHidden}
          exit={exit}
        />
      </ModalOverlay>
    </LightboxContext>
  );
}

interface ViewProps {
  images: LightboxImage[];
  index: number;
  loop: boolean;
  thumbnails: boolean;
  labels: LightboxLabels;
  onIndex: (index: number) => void;
  onClose: () => void;
  thumbOf: (index: number) => HTMLElement | undefined;
  onHide: (index: number | null) => void;
  exit: RefObject<(() => Promise<void>) | null>;
}

function LightboxView({ images, index, loop, thumbnails, labels, onIndex, onClose, thumbOf, onHide, exit }: ViewProps) {
  const reduce = useReducedMotion() ?? false;
  const count = images.length;
  const progress = useMotionValue(0);
  const fade = useMotionValue(1);
  const swap = useMotionValue(1);
  const slide = useMotionValue(0);
  const zoom = useMotionValue(1);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const [zoomed, setZoomed] = useState(false);
  const [news, setNews] = useState("");
  const [move, setMove] = useState({ id: 0, index, from: index, way: 0 });
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const parts = useRef(new Map<number, Partial<Record<Part, HTMLElement>>>());
  const offsets = useRef(new Map<number, number>());
  const aspects = useRef(new Map<number, number>());
  const geo = useRef({ vw: 0, vh: 0, x: 0, y: 0, w: 0, h: 0 });
  const origin = useRef<Origin | null>(null);
  const current = useRef(index);
  const intent = useRef(0);
  const fling = useRef(0);
  const target = useRef(1);
  const flying = useRef(false);
  const drag = useRef<Drag | null>(null);
  const lastTap = useRef<{ x: number; y: number; t: number } | null>(null);
  const painter = useRef(() => {});
  const keys = useRef({ toggle: (_x?: number, _y?: number) => {} });

  const wrap = (i: number) => (loop && count > 0 ? ((i % count) + count) % count : i);
  const canGo = (way: number) => count > 1 && (loop || (index + way >= 0 && index + way < count));

  if (move.index !== index) {
    let way = intent.current;
    if (way === 0) {
      way = Math.sign(index - move.index);
      if (loop && count > 2) way = (index - move.index + count) % count <= count / 2 ? 1 : -1;
    }
    setMove({ id: move.id + 1, index, from: move.index, way });
  }

  const slots: { i: number; k: number }[] = [];
  const add = (i: number, k: number) => {
    if (i < 0 || i >= count || slots.some((s) => s.i === i)) return;
    slots.push({ i, k });
  };
  add(index, 0);
  if (!reduce && move.from !== index) add(move.from, -move.way);
  add(wrap(index + 1), 1);
  add(wrap(index - 1), -1);

  const measure = () => {
    const r = root.current;
    const s = stage.current;
    if (!r || !s) return;
    const b = s.getBoundingClientRect();
    geo.current = { vw: r.clientWidth, vh: r.clientHeight, x: b.left, y: b.top, w: b.width, h: b.height };
  };

  const fit = (i: number): Box => {
    const g = geo.current;
    const a = aspects.current.get(i) ?? 4 / 3;
    const w = Math.max(1, Math.min(g.w, g.h * a));
    const h = w / a;
    return { x: g.x + (g.w - w) / 2, y: g.y + (g.h - h) / 2, w, h };
  };

  const bounds = (z: number) => {
    const f = fit(current.current);
    const g = geo.current;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    const [x0, x1] = span(cx, (f.w * z) / 2, 0, g.vw);
    const [y0, y1] = span(cy, (f.h * z) / 2, 0, g.vh);
    return { x0, x1, y0, y1, cx, cy, f };
  };

  const paint = () => {
    const g = geo.current;
    if (!g.vw) return;
    const p = progress.get();
    const pc = Math.max(0, p);
    const shown = Math.min(1, pc) * fade.get();
    if (backdrop.current) backdrop.current.style.opacity = String(shown);
    if (chrome.current) chrome.current.style.opacity = String(shown);
    const s = slide.get();
    const z = zoom.get();
    const T = origin.current;
    for (const [i, el] of parts.current) {
      const { slot, zoom: zoomer, fly, img, caption } = el;
      if (!slot || !zoomer || !fly || !img) continue;
      const k = offsets.current.get(i) ?? 0;
      const f = fit(i);
      slot.style.width = `${f.w}px`;
      slot.style.height = `${f.h}px`;
      slot.style.transform = `translate(${f.x + k * g.vw + s}px, ${f.y}px)`;
      if (k === 0 && i === current.current) {
        zoomer.style.transform = `translate(${panX.get()}px, ${panY.get()}px) scale(${z})`;
        if (T && Math.abs(p - 1) > 0.0001) {
          const bx = lerp(T.x, f.x, pc);
          const by = lerp(T.y, f.y, pc);
          const sx = Math.max(0.001, lerp(T.w, f.w, pc) / f.w);
          const sy = Math.max(0.001, lerp(T.h, f.h, pc) / f.h);
          const sc = Math.max(sx, sy);
          const r = lerp(T.r, RADIUS, pc);
          fly.style.transform = `translate(${bx - f.x}px, ${by - f.y}px) scale(${sx}, ${sy})`;
          fly.style.borderRadius = `${r / sx}px / ${r / sy}px`;
          img.style.transform = `scale(${sc / sx}, ${sc / sy})`;
        } else {
          fly.style.transform = "";
          fly.style.borderRadius = `${RADIUS}px`;
          img.style.transform = "";
        }
        const will = flying.current ? "transform" : "";
        fly.style.willChange = will;
        img.style.willChange = will;
        slot.style.opacity = String(swap.get());
        if (caption) caption.style.opacity = String(clamp((pc - 0.6) / 0.4, 0, 1) * clamp(1 - (z - 1) * 4, 0, 1));
      } else {
        zoomer.style.transform = "";
        fly.style.transform = "";
        fly.style.borderRadius = `${RADIUS}px`;
        img.style.transform = "";
        slot.style.opacity = "";
        if (caption) caption.style.opacity = "";
      }
    }
  };

  const learn = (i: number, img: HTMLImageElement) => {
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) return;
    const a = img.naturalWidth / img.naturalHeight;
    if (aspects.current.get(i) === a) return;
    aspects.current.set(i, a);
    painter.current();
  };

  const part = (i: number, name: Part) => (el: HTMLElement | null) => {
    const map = parts.current;
    const entry = map.get(i) ?? {};
    if (el) entry[name] = el;
    else delete entry[name];
    if (Object.keys(entry).length > 0) map.set(i, entry);
    else map.delete(i);
    if (el instanceof HTMLImageElement) learn(i, el);
  };

  const originOf = (i: number): Origin | null => {
    const el = thumbOf(i);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const g = geo.current;
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= g.vh || r.left >= g.vw) return null;
    const thumbImg = el.querySelector("img");
    if (thumbImg) learn(i, thumbImg);
    return {
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      r: Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
    };
  };

  const zoomTo = (z: number, x: number, y: number) => {
    target.current = z;
    setZoomed(z > 1);
    if (reduce) {
      zoom.jump(z);
      panX.jump(x);
      panY.jump(y);
      return;
    }
    animate(zoom, z, SETTLE);
    animate(panX, x, SETTLE);
    animate(panY, y, SETTLE);
  };

  const toggle = (px?: number, py?: number) => {
    if (target.current > 1) {
      zoomTo(1, 0, 0);
      return;
    }
    const b = bounds(ZOOM);
    const dx = clamp((px ?? b.cx) - b.cx, -b.f.w / 2, b.f.w / 2);
    const dy = clamp((py ?? b.cy) - b.cy, -b.f.h / 2, b.f.h / 2);
    zoomTo(ZOOM, clamp(-(ZOOM - 1) * dx, b.x0, b.x1), clamp(-(ZOOM - 1) * dy, b.y0, b.y1));
  };

  const step = (way: number) => {
    if (!canGo(way)) return;
    intent.current = way;
    onIndex(wrap(index + way));
  };

  const jumpTo = (i: number) => {
    if (i === index || i < 0 || i >= count) return;
    intent.current = Math.sign(i - index);
    onIndex(i);
  };

  useLayoutEffect(() => {
    painter.current = paint;
    keys.current.toggle = toggle;
    current.current = index;
    offsets.current = new Map(slots.map((s) => [s.i, s.k]));
  });

  useLayoutEffect(() => {
    measure();
    const from = reduce ? null : originOf(index);
    if (from) {
      origin.current = from;
      flying.current = true;
      onHide(index);
      progress.jump(0);
      paint();
      animate(progress, 1, SETTLE).then(() => {
        flying.current = false;
        painter.current();
      });
    } else {
      progress.jump(1);
      fade.jump(0);
      paint();
      animate(fade, 1, { duration: reduce ? 0.12 : 0.2, ease: "easeOut" });
    }
  }, []);

  useLayoutEffect(() => {
    if (move.way === 0) return;
    intent.current = 0;
    target.current = 1;
    setZoomed(false);
    zoom.jump(1);
    panX.jump(0);
    panY.jump(0);
    if (origin.current && !reduce) onHide(index);
    const v = fling.current;
    fling.current = 0;
    if (reduce) {
      slide.jump(0);
      swap.jump(0);
      animate(swap, 1, { duration: 0.12, ease: "easeOut" });
    } else {
      const id = move.id;
      slide.jump(slide.get() + move.way * geo.current.vw);
      animate(slide, 0, { ...SETTLE, velocity: v }).then(() =>
        setMove((m) => (m.id === id ? { ...m, from: m.index } : m)),
      );
    }
    setNews(`${labels.picture(index + 1, count)}. ${images[index]?.alt ?? ""}`);
    const s = strip.current;
    const button = s?.children[index] as HTMLElement | undefined;
    if (s && button)
      s.scrollTo({
        left: button.offsetLeft - (s.clientWidth - button.offsetWidth) / 2,
        behavior: reduce ? "instant" : "smooth",
      });
  }, [move.id]);

  useLayoutEffect(() => {
    paint();
  });

  useLayoutEffect(() => {
    exit.current = () =>
      new Promise<void>((done) => {
        drag.current = null;
        measure();
        const i = current.current;
        const to = reduce ? null : originOf(i);
        const finish = () => {
          onHide(null);
          const back = thumbOf(i);
          if (back && root.current?.parentElement?.contains(document.activeElement))
            back.focus({ preventScroll: true });
          done();
        };
        if (to) {
          origin.current = to;
          flying.current = true;
          onHide(i);
          target.current = 1;
          animate(zoom, 1, SETTLE);
          animate(panX, 0, SETTLE);
          animate(panY, 0, SETTLE);
          animate(slide, 0, SETTLE);
          animate(progress, 0, SETTLE).then(finish);
        } else {
          animate(fade, 0, { duration: reduce ? 0.1 : 0.12, ease: "easeIn" }).then(finish);
        }
      });
    return () => {
      exit.current = null;
    };
  });

  useEffect(() => {
    const run = () => painter.current();
    const offs = [progress, fade, swap, slide, zoom, panX, panY].map((v) => v.on("change", run));
    const resize = () => {
      measure();
      if (target.current > 1) {
        const b = bounds(zoom.get());
        panX.jump(clamp(panX.get(), b.x0, b.x1));
        panY.jump(clamp(panY.get(), b.y0, b.y1));
      }
      run();
    };
    window.addEventListener("resize", resize);
    const ro = new ResizeObserver(resize);
    if (stage.current) ro.observe(stage.current);
    const el = surface.current;
    let total = 0;
    let quiet = 0;
    let idle = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.timeStamp < quiet) return;
      total += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        total = 0;
      }, 180);
      if (Math.abs(total) < 40) return;
      const zoomIn = total < 0;
      total = 0;
      if (zoomIn === target.current > 1) return;
      quiet = e.timeStamp + 320;
      keys.current.toggle(e.clientX, e.clientY);
    };
    el?.addEventListener("wheel", wheel, { passive: false });
    return () => {
      for (const off of offs) off();
      window.removeEventListener("resize", resize);
      ro.disconnect();
      el?.removeEventListener("wheel", wheel);
      window.clearTimeout(idle);
    };
  }, []);

  const settle = (d: Drag, v: { x: number; y: number }) => {
    if (d.mode === "pan") {
      const b = bounds(zoom.get());
      const x = clamp(panX.get() + v.x * 100, b.x0, b.x1);
      const y = clamp(panY.get() + v.y * 100, b.y0, b.y1);
      if (reduce) {
        panX.jump(x);
        panY.jump(y);
      } else {
        animate(panX, x, { ...SETTLE, velocity: v.x * 1000 });
        animate(panY, y, { ...SETTLE, velocity: v.y * 1000 });
      }
    } else if (d.mode === "swipe") {
      const off = slide.get();
      const reach = Math.min(120, geo.current.vw * 0.2);
      const way = off < 0 && (off < -reach || v.x < -0.4) ? 1 : off > 0 && (off > reach || v.x > 0.4) ? -1 : 0;
      if (way !== 0 && canGo(way)) {
        fling.current = v.x * 1000;
        step(way);
      } else if (reduce) slide.jump(0);
      else animate(slide, 0, { ...SETTLE, velocity: v.x * 1000 });
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    slide.stop();
    panX.stop();
    panY.stop();
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      mode: "none",
      moved: false,
      picture: e.target instanceof Element && e.target.closest("[data-picture]") !== null,
      slide: slide.get(),
      panX: panX.get(),
      panY: panY.get(),
      samples: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }],
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (d.samples.length > 8) d.samples.shift();
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      d.mode = target.current > 1 ? "pan" : count > 1 && Math.abs(dx) >= Math.abs(dy) ? "swipe" : "none";
    }
    if (d.mode === "pan") {
      const b = bounds(zoom.get());
      panX.set(rubber(d.panX + dx, b.x0, b.x1));
      panY.set(rubber(d.panY + dy, b.y0, b.y1));
    } else if (d.mode === "swipe") {
      let v = d.slide + dx;
      if (!loop && ((index === 0 && v > 0) || (index === count - 1 && v < 0))) v *= 0.35;
      slide.set(v);
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.moved) {
      settle(d, speed(d.samples));
      return;
    }
    const prev = lastTap.current;
    if (prev && e.timeStamp - prev.t < 320 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 30) {
      lastTap.current = null;
      if (d.picture || target.current > 1) toggle(e.clientX, e.clientY);
      return;
    }
    lastTap.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (!d.picture) onClose();
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    settle(d, { x: 0, y: 0 });
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Home") jumpTo(0);
    else if (e.key === "End") jumpTo(count - 1);
    else if ((e.key === "+" || e.key === "=") && target.current <= 1) toggle();
    else if (e.key === "-" && target.current > 1) toggle();
    else return;
    e.preventDefault();
  };

  return (
    <AriaModal className="size-full outline-none">
      <div role="presentation" onKeyDown={onKeyDown} className="size-full">
        <Dialog
          aria-label={labels.dialog}
          render={(domProps) => <section {...domProps} aria-modal="true" />}
          className="relative size-full outline-none"
        >
          <div ref={root} className="absolute inset-0 overflow-hidden">
            <div ref={backdrop} className="absolute inset-0 bg-background/92" style={{ opacity: 0 }} />
            <div
              ref={surface}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              className="absolute inset-0 touch-none select-none"
            >
              {slots.map(({ i, k }) => {
                const image = images[i];
                return (
                  <div
                    key={i}
                    ref={part(i, "slot")}
                    aria-hidden={k !== 0 || undefined}
                    inert={k !== 0 || undefined}
                    className="absolute top-0 left-0"
                  >
                    <div ref={part(i, "zoom")} className="size-full origin-center">
                      <div
                        ref={part(i, "fly")}
                        data-picture={k === 0 || undefined}
                        className={cn(
                          "size-full origin-top-left overflow-hidden bg-muted",
                          k === 0 && (zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"),
                        )}
                        style={{ borderRadius: RADIUS }}
                      >
                        <img
                          ref={part(i, "img")}
                          src={image.src}
                          alt={k === 0 ? image.alt : ""}
                          draggable={false}
                          onLoad={(e) => learn(i, e.currentTarget)}
                          className="size-full origin-center object-cover"
                        />
                      </div>
                    </div>
                    {image.caption != null ? (
                      <p
                        ref={part(i, "caption")}
                        className="absolute top-full left-1/2 mt-3 line-clamp-2 w-[max(100%,280px)] max-w-[calc(100vw-32px)] -translate-x-1/2 text-center text-sm leading-5 text-pretty text-foreground/80"
                      >
                        {image.caption}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div ref={chrome} className="pointer-events-none absolute inset-0" style={{ opacity: 0 }}>
              <div className="absolute inset-x-0 top-0 flex h-14 items-center justify-between px-3">
                <p
                  aria-hidden="true"
                  className={cn(
                    "rounded-full px-2.5 py-1 text-sm tabular-nums text-muted-foreground transition-colors duration-200",
                    zoomed && "bg-background/70",
                  )}
                >
                  {labels.counter(index + 1, count)}
                </p>
                <div
                  className={cn(
                    "pointer-events-auto flex items-center gap-0.5 rounded-full p-0.5 transition-colors duration-200",
                    zoomed && "bg-background/70",
                  )}
                >
                  <IconButton
                    variant="ghost"
                    aria-label={zoomed ? labels.zoomOut : labels.zoomIn}
                    onPress={() => toggle()}
                    className="rounded-full text-muted-foreground data-[hovered]:text-foreground"
                  >
                    <MorphIcon shapes={zoomShapes} shape={zoomed ? "out" : "in"} strokeWidth={2} />
                  </IconButton>
                  <CloseButton size="lg" aria-label={labels.close} onPress={onClose} className="size-9" />
                </div>
              </div>
              <div
                ref={stage}
                className={cn(
                  "absolute inset-x-4 top-14 sm:inset-x-20",
                  thumbnails && count > 1 ? "bottom-32" : "bottom-16",
                )}
              >
                {count > 1 ? (
                  <>
                    <IconButton
                      variant="secondary"
                      size="lg"
                      aria-label={labels.previous}
                      isDisabled={!canGo(-1)}
                      onPress={() => step(-1)}
                      className="pointer-events-auto absolute top-1/2 left-2 -translate-y-1/2 rounded-full sm:-left-16"
                    >
                      <ChevronLeft />
                    </IconButton>
                    <IconButton
                      variant="secondary"
                      size="lg"
                      aria-label={labels.next}
                      isDisabled={!canGo(1)}
                      onPress={() => step(1)}
                      className="pointer-events-auto absolute top-1/2 right-2 -translate-y-1/2 rounded-full sm:-right-16"
                    >
                      <ChevronRight />
                    </IconButton>
                  </>
                ) : null}
              </div>
              {thumbnails && count > 1 ? (
                <div className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-4">
                  <div
                    ref={strip}
                    className="pointer-events-auto relative flex max-w-full gap-2 overflow-x-auto p-1 [scrollbar-width:none]"
                  >
                    {images.map((image, i) => (
                      <AriaButton
                        key={image.src}
                        aria-label={labels.picture(i + 1, count)}
                        aria-current={i === index ? "true" : undefined}
                        onPress={() => jumpTo(i)}
                        className={cn(
                          "relative h-12 w-16 shrink-0 cursor-default overflow-hidden rounded-md outline-none",
                          "transition-[opacity,box-shadow] duration-150 ease-settle",
                          i === index ? "ring-2 ring-brand" : "opacity-50 data-[hovered]:opacity-90",
                          "data-[focus-visible]:opacity-100 data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
                        )}
                      >
                        <img src={image.src} alt="" draggable={false} className="size-full object-cover" />
                      </AriaButton>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <span className="sr-only" aria-live="polite">
              {news}
            </span>
          </div>
        </Dialog>
      </div>
    </AriaModal>
  );
}

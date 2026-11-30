"use client";

import { type ComponentProps, type PointerEvent as ReactPointerEvent, useLayoutEffect, useRef, useState } from "react";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type ScrollAreaOrientation = "vertical" | "horizontal" | "both";
export type ScrollAreaType = "hover" | "scroll" | "always";

export interface ScrollAreaProps extends ComponentProps<"div"> {
  orientation?: ScrollAreaOrientation;
  type?: ScrollAreaType;
  fade?: boolean;
  fine?: boolean | number;
}

type Axis = "x" | "y";

interface Measure {
  max: number;
  len: number;
  size: number;
  at: number;
  over: boolean;
  shown: boolean;
}

interface Grip {
  axis: Axis;
  id: number;
  last: number;
  pos: number;
  t: number;
  k: number;
  log: number[];
}

interface Hold {
  axis: Axis;
  id: number;
  dir: number;
  at: number;
  goal: number;
  k: number;
  timer: number;
}

interface Control {
  enter(event: ReactPointerEvent): void;
  leave(event: ReactPointerEvent): void;
}

const MIN = 24;
const FADE = 32;
const LINGER = 900;
const LEAVE = 450;
const DELAY = 340;
const EVERY = 70;
const PACE = 80;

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

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

export function ScrollArea({
  orientation = "vertical",
  type = "hover",
  fade = true,
  fine = true,
  className,
  children,
  onPointerEnter,
  onPointerLeave,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  ...props
}: ScrollAreaProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const barY = useRef<HTMLDivElement>(null);
  const barX = useRef<HTMLDivElement>(null);
  const control = useRef<Control | null>(null);
  const [scrollable, setScrollable] = useState(false);
  const hasX = orientation !== "vertical";
  const hasY = orientation !== "horizontal";
  const both = hasX && hasY;
  const lowest = fine === false ? 1 : fine === true ? 0.3 : clamp(fine, 0.05, 1);

  useLayoutEffect(() => {
    const vp = viewport.current;
    const box = content.current;
    if (!vp || !box) return;
    const bars: Record<Axis, HTMLDivElement | null> = { x: hasX ? barX.current : null, y: hasY ? barY.current : null };
    const thumbs: Record<Axis, HTMLElement | null> = {
      x: bars.x?.firstElementChild as HTMLElement | null,
      y: bars.y?.firstElementChild as HTMLElement | null,
    };
    const axes: Axis[] = [];
    if (bars.y && thumbs.y) axes.push("y");
    if (bars.x && thumbs.x) axes.push("x");
    const m: Record<Axis, Measure> = {
      x: { max: 0, len: 0, size: -1, at: 0, over: false, shown: false },
      y: { max: 0, len: 0, size: -1, at: 0, over: false, shown: false },
    };
    const near: Record<Axis, boolean> = { x: false, y: false };
    let rtl = getComputedStyle(vp).direction === "rtl";
    let frame = 0;
    let mask = "";
    let can = false;
    let hovering = false;
    let lingering = false;
    let lingerTimer = 0;
    let leaveTimer = 0;
    let grip: Grip | null = null;
    let hold: Hold | null = null;

    const read = (axis: Axis) => (axis === "y" ? vp.scrollTop : rtl ? m.x.max + vp.scrollLeft : vp.scrollLeft);
    const place = (axis: Axis, v: number) => (axis === "y" ? v : rtl ? v - m.x.max : v);

    const visible = (axis: Axis) =>
      m[axis].over &&
      (type === "always" ||
        grip?.axis === axis ||
        hold?.axis === axis ||
        near[axis] ||
        lingering ||
        (type === "hover" && hovering));

    const update = () => {
      frame = 0;
      const cw = vp.clientWidth;
      const ch = vp.clientHeight;
      const sw = vp.scrollWidth;
      const sh = vp.scrollHeight;
      m.x.max = Math.max(0, sw - cw);
      m.y.max = Math.max(0, sh - ch);
      const lenX = bars.x ? bars.x.offsetWidth : 0;
      const lenY = bars.y ? bars.y.offsetHeight : 0;
      const posX = clamp(read("x"), 0, m.x.max);
      const posY = clamp(read("y"), 0, m.y.max);
      for (const axis of axes) {
        const s = m[axis];
        const len = axis === "y" ? lenY : lenX;
        const total = axis === "y" ? sh : sw;
        const client = axis === "y" ? ch : cw;
        const pos = axis === "y" ? posY : posX;
        s.over = s.max > 0.5 && len > 0;
        s.len = len;
        const size = s.over ? Math.round(clamp((len * client) / total, Math.min(MIN, len), len)) : 0;
        s.at = s.over ? ((len - size) * pos) / s.max : 0;
        const thumb = thumbs[axis] as HTMLElement;
        if (size !== s.size) {
          s.size = size;
          thumb.style[axis === "y" ? "height" : "width"] = `${size}px`;
        }
        thumb.style.transform = axis === "y" ? `translate3d(0,${s.at}px,0)` : `translate3d(${s.at}px,0,0)`;
      }
      if (fade) {
        const top = hasY && m.y.over ? Math.round(Math.min(FADE, posY)) : 0;
        const bottom = hasY && m.y.over ? Math.round(Math.min(FADE, m.y.max - posY)) : 0;
        const left = hasX && m.x.over ? Math.round(Math.min(FADE, posX)) : 0;
        const right = hasX && m.x.over ? Math.round(Math.min(FADE, m.x.max - posX)) : 0;
        const layers: string[] = [];
        if (top || bottom || left || right) {
          if (hasY)
            layers.push(
              `linear-gradient(to bottom,transparent,#000 ${top}px,#000 calc(100% - ${bottom}px),transparent)`,
            );
          if (hasX)
            layers.push(
              `linear-gradient(to right,transparent,#000 ${left}px,#000 calc(100% - ${right}px),transparent)`,
            );
        }
        const next = layers.length ? layers.join(",") : "none";
        if (next !== mask) {
          mask = next;
          vp.style.maskImage = next;
          vp.style.setProperty("mask-composite", layers.length > 1 ? "intersect" : "");
        }
      }
      const nowCan = axes.some((axis) => m[axis].over);
      if (nowCan !== can) {
        can = nowCan;
        setScrollable(nowCan);
      }
      for (const axis of axes) {
        const s = m[axis];
        const show = visible(axis);
        if (show !== s.shown) {
          s.shown = show;
          bars[axis]?.toggleAttribute("data-visible", show);
        }
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const linger = () => {
      lingering = true;
      window.clearTimeout(lingerTimer);
      lingerTimer = window.setTimeout(() => {
        lingering = false;
        schedule();
      }, LINGER);
    };

    const onScroll = () => {
      linger();
      schedule();
    };

    const onFocus = () => {
      if (!vp.matches(":focus-visible")) return;
      linger();
      schedule();
    };

    const observer = new ResizeObserver(() => {
      rtl = getComputedStyle(vp).direction === "rtl";
      schedule();
    });
    observer.observe(vp);
    observer.observe(box);

    control.current = {
      enter(event) {
        if (event.pointerType === "touch") return;
        window.clearTimeout(leaveTimer);
        if (hovering) return;
        hovering = true;
        schedule();
      },
      leave(event) {
        if (event.pointerType === "touch") return;
        window.clearTimeout(leaveTimer);
        leaveTimer = window.setTimeout(() => {
          hovering = false;
          schedule();
        }, LEAVE);
      },
    };

    const along = (axis: Axis, event: PointerEvent, k: number) => {
      const bar = bars[axis] as HTMLDivElement;
      const r = bar.getBoundingClientRect();
      return axis === "y" ? (event.clientY - r.top) / k : (event.clientX - r.left) / k;
    };

    const scale = (axis: Axis) => {
      const bar = bars[axis] as HTMLDivElement;
      const r = bar.getBoundingClientRect();
      return axis === "y" ? r.height / Math.max(1, bar.offsetHeight) : r.width / Math.max(1, bar.offsetWidth);
    };

    const reached = (h: Hold) => {
      const s = m[h.axis];
      const p = s.max ? ((s.len - s.size) * h.goal) / s.max : 0;
      return h.dir > 0 ? p + s.size >= h.at || h.goal >= s.max : p <= h.at || h.goal <= 0;
    };

    const page = (h: Hold) => {
      const s = m[h.axis];
      const client = h.axis === "y" ? vp.clientHeight : vp.clientWidth;
      h.goal = clamp(h.goal + h.dir * client * 0.875, 0, s.max);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const v = place(h.axis, h.goal);
      vp.scrollTo(
        h.axis === "y"
          ? { top: v, behavior: reduce ? "auto" : "smooth" }
          : { left: v, behavior: reduce ? "auto" : "smooth" },
      );
    };

    const repeat = (h: Hold) => {
      if (hold !== h || reached(h)) return;
      page(h);
      h.timer = window.setTimeout(() => repeat(h), EVERY);
    };

    const mark = (axis: Axis, over: boolean) => {
      const thumb = thumbs[axis];
      if (thumb && thumb.hasAttribute("data-over") !== over) thumb.toggleAttribute("data-over", over);
    };

    const cleanups: (() => void)[] = [];

    for (const axis of axes) {
      const bar = bars[axis] as HTMLDivElement;
      const thumb = thumbs[axis] as HTMLElement;

      const down = (event: PointerEvent) => {
        if ((event.pointerType === "mouse" && event.button !== 0) || grip || hold) return;
        const s = m[axis];
        if (!s.over) return;
        event.preventDefault();
        event.stopPropagation();
        const k = scale(axis);
        const at = along(axis, event, k);
        bar.setPointerCapture(event.pointerId);
        if (at >= s.at && at <= s.at + s.size) {
          grip = {
            axis,
            id: event.pointerId,
            last: axis === "y" ? event.clientY : event.clientX,
            pos: clamp(read(axis), 0, s.max),
            t: event.timeStamp,
            k,
            log: [],
          };
          bar.setAttribute("data-drag", "");
          thumb.setAttribute("data-drag", "");
        } else {
          const h: Hold = {
            axis,
            id: event.pointerId,
            dir: at < s.at ? -1 : 1,
            at,
            goal: clamp(read(axis), 0, s.max),
            k,
            timer: 0,
          };
          hold = h;
          page(h);
          h.timer = window.setTimeout(() => repeat(h), DELAY);
        }
        schedule();
      };

      const move = (event: PointerEvent) => {
        if (grip && grip.axis === axis && grip.id === event.pointerId) {
          const here = axis === "y" ? event.clientY : event.clientX;
          const d = (here - grip.last) / grip.k;
          grip.last = here;
          const s = m[axis];
          const room = s.len - s.size;
          if (!d || room <= 0) return;
          const speed = pace(grip.log, event.timeStamp, Math.abs(d), event.timeStamp - grip.t);
          grip.t = event.timeStamp;
          const gain = lowest < 1 ? pointerGain(speed, lowest) : 1;
          grip.pos = clamp(grip.pos + ((d * s.max) / room) * gain, 0, s.max);
          if (axis === "y") vp.scrollTop = grip.pos;
          else vp.scrollLeft = place("x", grip.pos);
          return;
        }
        if (hold && hold.axis === axis && hold.id === event.pointerId) {
          hold.at = along(axis, event, hold.k);
          return;
        }
        if (event.pointerType === "touch") return;
        const s = m[axis];
        const at = along(axis, event, scale(axis));
        mark(axis, at >= s.at && at <= s.at + s.size);
      };

      const up = (event: PointerEvent) => {
        if (grip && grip.axis === axis && grip.id === event.pointerId) {
          grip = null;
          bar.removeAttribute("data-drag");
          thumb.removeAttribute("data-drag");
          linger();
        }
        if (hold && hold.axis === axis && hold.id === event.pointerId) {
          window.clearTimeout(hold.timer);
          hold = null;
          linger();
        }
        if (bar.hasPointerCapture(event.pointerId)) bar.releasePointerCapture(event.pointerId);
        schedule();
      };

      const enter = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        near[axis] = true;
        schedule();
      };

      const leave = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        near[axis] = false;
        mark(axis, false);
        linger();
        schedule();
      };

      const wheel = (event: WheelEvent) => {
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? vp.clientHeight : 1;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        const top = vp.scrollTop;
        const left = vp.scrollLeft;
        if (axis === "x" && !hasY) vp.scrollBy({ left: dx || dy });
        else vp.scrollBy({ left: dx, top: dy });
        if (vp.scrollTop !== top || vp.scrollLeft !== left) event.preventDefault();
      };

      bar.addEventListener("pointerdown", down);
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up);
      bar.addEventListener("pointercancel", up);
      bar.addEventListener("pointerenter", enter);
      bar.addEventListener("pointerleave", leave);
      bar.addEventListener("wheel", wheel, { passive: false });
      cleanups.push(() => {
        bar.removeEventListener("pointerdown", down);
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", up);
        bar.removeEventListener("pointercancel", up);
        bar.removeEventListener("pointerenter", enter);
        bar.removeEventListener("pointerleave", leave);
        bar.removeEventListener("wheel", wheel);
      });
    }

    vp.addEventListener("scroll", onScroll, { passive: true });
    vp.addEventListener("focus", onFocus);
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(lingerTimer);
      window.clearTimeout(leaveTimer);
      if (hold) window.clearTimeout(hold.timer);
      observer.disconnect();
      vp.removeEventListener("scroll", onScroll);
      vp.removeEventListener("focus", onFocus);
      for (const off of cleanups) off();
      for (const axis of axes) bars[axis]?.removeAttribute("data-visible");
      control.current = null;
      vp.style.maskImage = "";
      vp.style.removeProperty("mask-composite");
    };
  }, [hasX, hasY, type, fade, lowest]);

  const named = ariaLabel != null || labelledBy != null;

  return (
    <div
      {...props}
      data-slot="scroll-area"
      className={cn(
        "relative isolate flex flex-col",
        "has-[>[data-slot=scroll-area-viewport]:focus-visible]:ring-[3px] has-[>[data-slot=scroll-area-viewport]:focus-visible]:ring-ring",
        className,
      )}
      onPointerEnter={(event) => {
        control.current?.enter(event);
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        control.current?.leave(event);
        onPointerLeave?.(event);
      }}
    >
      <div
        ref={viewport}
        data-slot="scroll-area-viewport"
        tabIndex={scrollable ? 0 : undefined}
        role={scrollable ? "region" : undefined}
        aria-label={scrollable ? (named ? ariaLabel : "Scrollable content") : undefined}
        aria-labelledby={scrollable ? labelledBy : undefined}
        className={cn(
          "isolate min-h-0 flex-1 rounded-[inherit] outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          hasX && hasY
            ? "overflow-auto"
            : hasY
              ? "overflow-x-hidden overflow-y-auto"
              : "overflow-x-auto overflow-y-hidden",
        )}
      >
        <div ref={content} data-slot="scroll-area-content" className={cn(hasX && "w-max min-w-full")}>
          {children}
        </div>
      </div>
      {hasY ? (
        <div
          ref={barY}
          aria-hidden="true"
          data-slot="scroll-area-bar"
          data-axis="y"
          className={cn(
            "group/bar pointer-events-none absolute end-0 top-1 z-10 w-3 touch-none select-none opacity-0",
            "transition-opacity duration-150 ease-out data-[visible]:pointer-events-auto data-[visible]:opacity-100 data-[visible]:duration-200",
            both ? "bottom-3.5" : "bottom-1",
          )}
        >
          <div
            data-slot="scroll-area-thumb"
            className={cn(
              "absolute inset-x-0 top-0 mx-auto w-1.5 rounded-full bg-foreground/25 will-change-transform",
              "transition-[width,background-color] duration-150 ease-settle",
              "group-hover/bar:w-2 group-data-[drag]/bar:w-2 data-[drag]:bg-foreground/40 data-[over]:bg-foreground/40",
            )}
          />
        </div>
      ) : null}
      {hasX ? (
        <div
          ref={barX}
          aria-hidden="true"
          data-slot="scroll-area-bar"
          data-axis="x"
          className={cn(
            "group/bar pointer-events-none absolute bottom-0 start-1 z-10 h-3 touch-none select-none opacity-0",
            "transition-opacity duration-150 ease-out data-[visible]:pointer-events-auto data-[visible]:opacity-100 data-[visible]:duration-200",
            both ? "end-3.5" : "end-1",
          )}
        >
          <div
            data-slot="scroll-area-thumb"
            className={cn(
              "absolute inset-y-0 left-0 my-auto h-1.5 rounded-full bg-foreground/25 will-change-transform",
              "transition-[height,background-color] duration-150 ease-settle",
              "group-hover/bar:h-2 group-data-[drag]/bar:h-2 data-[drag]:bg-foreground/40 data-[over]:bg-foreground/40",
            )}
          />
        </div>
      ) : null}
    </div>
  );
}

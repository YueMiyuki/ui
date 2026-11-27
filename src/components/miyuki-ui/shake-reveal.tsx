"use client";

import { useReducedMotion } from "motion/react";
import { type ComponentProps, type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { usePointerShake } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface ShakeRevealProps extends ComponentProps<"div"> {
  duration?: number;
  strokes?: number;
  selector?: string;
  color?: string;
  onReveal?: (targets: HTMLElement[]) => void;
  disabled?: boolean;
}

const PRESSABLE =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="link"],[role="menuitem"],[role="option"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],[role="slider"],[tabindex]:not([tabindex="-1"])';

const HOLD = 600;

interface Ring {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: string;
  delay: number;
}

const keyframes = `
@keyframes miyuki-shake-reveal-ring {
  0% { opacity: 0; outline-offset: -1px; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  18% { opacity: 1; outline-offset: 3px; }
  52% { opacity: 1; outline-offset: 3px; animation-timing-function: cubic-bezier(0.4, 0, 0.7, 0.4); }
  100% { opacity: 0; outline-offset: 6px; }
}
@keyframes miyuki-shake-reveal-fade {
  0% { opacity: 0; }
  14% { opacity: 1; }
  55% { opacity: 1; animation-timing-function: ease-in; }
  100% { opacity: 0; }
}
`;

function cornerOf(el: Element, r: DOMRect) {
  const own = getComputedStyle(el).borderRadius;
  if (/[1-9]/.test(own)) return own;
  const inner = el.firstElementChild;
  const s = inner?.getBoundingClientRect();
  if (inner && s && Math.abs(s.width - r.width) < 2 && Math.abs(s.height - r.height) < 2) {
    const theirs = getComputedStyle(inner).borderRadius;
    if (/[1-9]/.test(theirs)) return theirs;
  }
  return "4px";
}

function shown(el: Element) {
  const check = (el as Element & { checkVisibility?: (o?: object) => boolean }).checkVisibility;
  return check ? check.call(el, { checkOpacity: true, checkVisibilityCSS: true }) : true;
}

export function ShakeReveal({
  duration = 1600,
  strokes,
  selector = PRESSABLE,
  color = "var(--brand)",
  onReveal,
  disabled = false,
  className,
  style,
  children,
  ref,
  ...props
}: ShakeRevealProps) {
  const reduce = useReducedMotion() ?? false;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [run, setRun] = useState<{ id: number; rings: Ring[] }>({ id: 0, rings: [] });
  const latest = useRef({ duration, selector, onReveal, reduce });
  useEffect(() => {
    latest.current = { duration, selector, onReveal, reduce };
  });

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );

  const reveal = useCallback((cx: number, cy: number) => {
    const root = rootRef.current;
    if (!root) return;
    const { selector, onReveal, reduce } = latest.current;
    const box = root.getBoundingClientRect();
    const k = root.offsetWidth ? box.width / root.offsetWidth : 1;
    const ox = (cx - box.left) / k;
    const oy = (cy - box.top) / k;
    const seen = new Set<Element>();
    const targets: HTMLElement[] = [];
    const rings: Ring[] = [];
    for (const found of root.querySelectorAll<HTMLElement>(selector)) {
      if (layerRef.current?.contains(found) || found.matches(':disabled,[aria-disabled="true"]')) continue;
      if (found.closest("[inert]")) continue;
      let el: HTMLElement | null = found;
      for (let a: HTMLElement | null = found; a && a !== root; a = a.parentElement) {
        const s = a.getBoundingClientRect();
        if (s.width / k < 4 || s.height / k < 4) el = a.parentElement;
      }
      if (!el || el === root || seen.has(el)) continue;
      const r = el.getBoundingClientRect();
      seen.add(el);
      if (!shown(el) || r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) continue;
      const x = (r.left - box.left) / k;
      const y = (r.top - box.top) / k;
      const w = r.width / k;
      const h = r.height / k;
      const d = Math.hypot(Math.max(x - ox, 0, ox - x - w), Math.max(y - oy, 0, oy - y - h));
      targets.push(el);
      rings.push({
        x: x - root.clientLeft + root.scrollLeft,
        y: y - root.clientTop + root.scrollTop,
        w,
        h,
        radius: cornerOf(el, r),
        delay: reduce ? 0 : Math.round(Math.min(400, (d / 100) * 30)),
      });
    }
    setRun((old) => ({ id: old.id + 1, rings }));
    onReveal?.(targets);
  }, []);

  useEffect(() => {
    if (!run.rings.length) return;
    const t = window.setTimeout(
      () => setRun((old) => (old.id === run.id ? { id: old.id, rings: [] } : old)),
      duration + 460,
    );
    return () => window.clearTimeout(t);
  }, [run, duration]);

  usePointerShake({
    strokes,
    disabled,
    onShake({ x, y }) {
      const r = rootRef.current?.getBoundingClientRect();
      if (r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) reveal(x, y);
    },
  });

  useEffect(() => {
    const root = rootRef.current;
    if (disabled || !root) return;
    let timer = 0;
    let held = false;
    const cancel = () => {
      window.clearTimeout(timer);
      timer = 0;
    };
    const onMove = (e: PointerEvent) => {
      pointer.current = e.pointerType === "touch" ? null : { x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      pointer.current = null;
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return cancel();
      if (e.repeat || timer) return;
      const active = document.activeElement;
      const focused =
        active instanceof HTMLElement && active !== document.body && root.contains(active) ? active : null;
      if (!focused && !pointer.current) return;
      timer = window.setTimeout(() => {
        timer = 0;
        held = true;
        const at = focused?.getBoundingClientRect();
        const p = at ? { x: at.left + at.width / 2, y: at.top + at.height / 2 } : pointer.current;
        if (p) reveal(p.x, p.y);
      }, HOLD);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return;
      cancel();
      if (held) e.preventDefault();
      held = false;
    };
    root.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", cancel);
    };
  }, [disabled, reveal]);

  return (
    <div ref={setRef} className={cn("relative", className)} style={style} {...props}>
      <style href="miyuki-shake-reveal" precedence="miyuki">
        {keyframes}
      </style>
      {children}
      <div
        ref={layerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{ "--miyuki-shake-reveal-color": color } as CSSProperties}
      >
        {run.rings.map((ring, i) => (
          <span
            key={`${run.id}-${i}`}
            className={cn(
              "absolute opacity-0 outline-[1.5px] outline-(--miyuki-shake-reveal-color) outline-solid",
              "bg-[color-mix(in_oklab,var(--miyuki-shake-reveal-color)_7%,transparent)] shadow-[0_0_0_5px_color-mix(in_oklab,var(--miyuki-shake-reveal-color)_13%,transparent)]",
              reduce
                ? "animate-[miyuki-shake-reveal-fade_both] [outline-offset:3px]"
                : "animate-[miyuki-shake-reveal-ring_both]",
            )}
            style={{
              left: ring.x,
              top: ring.y,
              width: ring.w,
              height: ring.h,
              borderRadius: ring.radius,
              animationDuration: `${duration}ms`,
              animationDelay: `${ring.delay}ms`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

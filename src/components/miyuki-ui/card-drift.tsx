"use client";

import { useReducedMotion } from "motion/react";
import {
  Children,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { usePointerLanding, usePointerMotion } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type CardDriftPause = "landing" | "hover" | "none";

export interface CardDriftProps<T> extends Omit<ComponentProps<"div">, "children"> {
  items?: readonly T[];
  renderItem?: (item: T, index: number) => ReactNode;
  children?: ReactNode;
  direction?: "left" | "right";
  duration?: number;
  pauseOn?: CardDriftPause;
  pauseOnHover?: boolean;
  gap?: number;
}

const EASE_MS = 400;

function useLanded(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const [landed, setLanded] = useState(false);
  const over = () => !!ref.current?.matches(":hover");
  usePointerLanding(ref, {
    disabled: !enabled,
    onLand: () => setLanded(true),
    onLeave: () => {
      if (!over()) setLanded(false);
    },
  });
  usePointerMotion({
    disabled: !enabled,
    onRest: () => {
      if (over()) setLanded(true);
    },
  });
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const leave = () => setLanded(false);
    el.addEventListener("pointerleave", leave);
    return () => el.removeEventListener("pointerleave", leave);
  }, [ref, enabled]);
  return enabled && landed;
}

function drifts(el: HTMLElement | null) {
  if (!el) return [];
  return el
    .getAnimations({ subtree: true })
    .filter((a) => a instanceof CSSAnimation && a.animationName.startsWith("miyuki-card-drift-"));
}

export function CardDrift<T>({
  items,
  renderItem,
  children,
  direction = "left",
  duration = 40,
  pauseOn,
  pauseOnHover,
  gap = 16,
  className,
  style,
  ref,
  ...props
}: CardDriftProps<T>) {
  const nodes: ReactNode[] =
    children != null ? Children.toArray(children) : (items ?? []).map((item, i) => renderItem?.(item, i));

  const mode: CardDriftPause = pauseOn ?? (pauseOnHover === undefined ? "landing" : pauseOnHover ? "hover" : "none");
  const reduced = useReducedMotion() ?? false;
  const root = useRef<HTMLDivElement | null>(null);
  const setRoot = useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  const group = useRef<HTMLUListElement>(null);
  const rate = useRef(1);
  const [copies, setCopies] = useState(2);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const landed = useLanded(root, mode === "landing" && !reduced);
  const held = mode !== "none" && (focused || (mode === "landing" ? landed : hovered));

  useEffect(() => {
    const el = root.current;
    const first = group.current;
    if (!el || !first) return;
    const ro = new ResizeObserver(() => {
      const need = first.offsetWidth > 0 ? Math.ceil(el.clientWidth / first.offsetWidth) + 1 : 2;
      setCopies(Math.max(2, Math.min(need, 8)));
    });
    ro.observe(el);
    ro.observe(first);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || mode === "none") return;
    const enter = (event: PointerEvent) => event.pointerType !== "touch" && setHovered(true);
    const leave = () => setHovered(false);
    const focusIn = () => setFocused(true);
    const focusOut = (event: FocusEvent) => {
      if (!el.contains(event.relatedTarget as Node | null)) setFocused(false);
    };
    if (mode === "hover") {
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
    }
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
      setHovered(false);
      setFocused(false);
    };
  }, [mode]);

  useEffect(() => {
    for (const a of drifts(root.current)) a.playbackRate = rate.current;
  });

  useEffect(() => {
    const to = held ? 0 : 1;
    const from = rate.current;
    if (from === to) return;
    const span = EASE_MS * Math.abs(to - from);
    const anims = drifts(root.current);
    let start = -1;
    let frame = 0;
    const step = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, (now - start) / span);
      rate.current = from + (to - from) * t * t * (3 - 2 * t);
      for (const a of anims) a.playbackRate = rate.current;
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [held]);

  const rng = createRng(`miyuki-card-drift-${nodes.length}`);
  const bobs = nodes.map(() => ({ period: rng.range(5.5, 8.5), delay: rng.range(0, 8) }));

  return (
    <div
      {...props}
      ref={setRoot}
      data-held={held || undefined}
      className={cn(
        "group/row overflow-x-clip py-3 motion-reduce:overflow-x-auto motion-reduce:px-[8%]",
        "[mask-image:linear-gradient(to_right,transparent,#000_9%,#000_91%,transparent)]",
        className,
      )}
      style={
        {
          "--miyuki-card-drift-duration": `${duration}s`,
          "--miyuki-card-drift-copies": copies,
          ...style,
        } as CSSProperties
      }
    >
      <div
        className={cn(
          "flex w-max animate-[miyuki-card-drift-scroll_var(--miyuki-card-drift-duration)_linear_infinite] motion-reduce:animate-none",
          direction === "right" && "[animation-direction:reverse]",
        )}
      >
        {Array.from({ length: copies }, (_, copy) => (
          <ul
            key={copy}
            ref={copy === 0 ? group : undefined}
            aria-hidden={copy > 0 || undefined}
            inert={copy > 0}
            className={cn("flex shrink-0 items-stretch", copy > 0 && "motion-reduce:hidden")}
            style={{ gap, paddingRight: gap }}
          >
            {nodes.map((node, i) => (
              <li
                key={i}
                className="flex shrink-0 animate-[miyuki-card-drift-bob_ease-in-out_infinite] motion-reduce:animate-none"
                style={{
                  animationDuration: `${bobs[i].period.toFixed(2)}s`,
                  animationDelay: `-${bobs[i].delay.toFixed(2)}s`,
                }}
              >
                {node}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <style href="miyuki-card-drift" precedence="miyuki">{`
        @keyframes miyuki-card-drift-scroll {
          to { transform: translateX(calc(-100% / var(--miyuki-card-drift-copies))); }
        }
        @keyframes miyuki-card-drift-bob {
          0%, 100% { transform: translateY(2px); }
          50% { transform: translateY(-2px); }
        }
      `}</style>
    </div>
  );
}

"use client";

import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import {
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { joinBoxes, useForgivingEdge, usePointerLanding } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface LinkPeekContent {
  image: string;
  title: string;
  description?: string;
}

export interface LinkPeekProps extends Omit<ComponentProps<"a">, "children" | "href"> {
  href: string;
  children: ReactNode;
  preview: LinkPeekContent;
  width?: number;
  side?: "top" | "bottom";
  delay?: number;
  forgiveness?: number;
  ref?: Ref<HTMLAnchorElement>;
}

function hostOf(href: string) {
  try {
    return new URL(href).host.replace(/^www\./, "");
  } catch {
    return href;
  }
}

const EDGE = 8;
const PEEK = "miyuki:peek";
const AIMED = 600;

const clock = () => performance.now();

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function LinkPeek({
  href,
  children,
  preview,
  width = 240,
  side = "top",
  delay = 0,
  forgiveness = 1,
  ref,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: LinkPeekProps) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const base = useRef(0);
  const link = useRef<HTMLAnchorElement | null>(null);
  const card = useRef<HTMLSpanElement | null>(null);
  const over = useRef(false);
  const known = useRef(true);
  const lastX = useRef(0);
  const closedAt = useRef(Number.NEGATIVE_INFINITY);
  const dismissed = useRef(false);
  const nudge = useMotionValue(0);
  const x = useSpring(nudge, { stiffness: 420, damping: 34 });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const bind = useCallback(
    (node: HTMLAnchorElement | null) => {
      link.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const place = (el: HTMLAnchorElement) => {
    const r = el.getBoundingClientRect();
    const k = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;
    const centre = r.left + r.width / 2;
    const left = centre - (width * k) / 2;
    const fitted = Math.min(Math.max(EDGE, left), window.innerWidth - width * k - EDGE);
    base.current = (fitted - left) / k;
  };

  const aim = (el: HTMLAnchorElement, clientX: number) => {
    const r = el.getBoundingClientRect();
    const k = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;
    const offset = (clientX - (r.left + r.width / 2)) / k;
    const reach = width * 0.12;
    nudge.set(base.current + (reduce ? 0 : Math.max(-reach, Math.min(reach, offset * 0.22))));
  };

  const show = (wait: number) => {
    window.clearTimeout(timer.current);
    const go = () => {
      const el = link.current;
      if (!el) return;
      place(el);
      nudge.jump(base.current);
      x.jump(base.current);
      if (over.current) aim(el, lastX.current);
      setOpen(true);
      document.dispatchEvent(new CustomEvent(PEEK, { detail: el }));
    };
    if (wait > 0)
      timer.current = window.setTimeout(() => {
        if (over.current && !dismissed.current) go();
      }, wait);
    else go();
  };

  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  const dismiss = () => {
    dismissed.current = over.current;
    hide();
  };

  const edge = useForgivingEdge({
    active: open,
    forgiveness,
    bodies: () => {
      const a = link.current?.getBoundingClientRect();
      if (!a) return [];
      const c = card.current?.getBoundingClientRect();
      return c ? [a, joinBoxes(a, c), joinBoxes(c, a)] : [a];
    },
    onLeave() {
      if (!link.current?.matches(":focus-visible")) hide();
    },
    onMove(m, inside) {
      if (inside || over.current) known.current = true;
      if (known.current) return;
      const r = link.current?.getBoundingClientRect();
      if (!r) return;
      const dx = clamp(m.x, r.left, r.right) - m.x;
      const dy = clamp(m.y, r.top, r.bottom) - m.y;
      if (dx * m.vx + dy * m.vy <= 0) hide();
    },
    onRest() {
      if (!known.current && !over.current) hide();
    },
  });

  usePointerLanding(link, {
    group: "peek",
    open,
    onLand() {
      if (open || dismissed.current || (!over.current && clock() - closedAt.current < AIMED)) return;
      known.current = over.current;
      edge.arm(over.current);
      show(delay);
    },
  });

  useEffect(() => {
    if (!open) {
      known.current = true;
      closedAt.current = clock();
      return;
    }
    const other = (e: Event) => {
      if (e instanceof CustomEvent && e.detail !== link.current) hide();
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener(PEEK, other);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener(PEEK, other);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const above = side === "top";

  return (
    <a
      {...props}
      ref={bind}
      href={href}
      onPointerEnter={(e: PointerEvent<HTMLAnchorElement>) => {
        onPointerEnter?.(e);
        if (e.pointerType === "touch") return;
        over.current = true;
        known.current = true;
        lastX.current = e.clientX;
        edge.arm(true);
      }}
      onPointerMove={(e: PointerEvent<HTMLAnchorElement>) => {
        onPointerMove?.(e);
        if (e.pointerType === "touch") return;
        lastX.current = e.clientX;
        if (open) aim(e.currentTarget, e.clientX);
      }}
      onPointerLeave={(e: PointerEvent<HTMLAnchorElement>) => {
        onPointerLeave?.(e);
        over.current = false;
        dismissed.current = false;
        if (!open) window.clearTimeout(timer.current);
      }}
      onFocus={(e: FocusEvent<HTMLAnchorElement>) => {
        onFocus?.(e);
        if (e.currentTarget.matches(":focus-visible")) show(0);
      }}
      onBlur={(e: FocusEvent<HTMLAnchorElement>) => {
        onBlur?.(e);
        hide();
      }}
      onKeyDown={(e: KeyboardEvent<HTMLAnchorElement>) => {
        onKeyDown?.(e);
        if (e.key === "Escape" && open) dismiss();
      }}
      className={cn(
        "relative rounded-sm font-medium whitespace-nowrap text-brand-strong underline decoration-brand/35 decoration-1 underline-offset-[3px] outline-none",
        "transition-[text-decoration-color,box-shadow] duration-150 ease-settle hover:decoration-brand",
        "focus-visible:ring-[3px] focus-visible:ring-ring",
        className,
      )}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            key="preview"
            ref={card}
            aria-hidden="true"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: above ? 6 : -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.1 } }
                : { opacity: 0, y: above ? 4 : -4, scale: 0.98, transition: { duration: 0.12, ease: "easeIn" } }
            }
            transition={reduce ? { duration: 0.12 } : { type: "spring", stiffness: 420, damping: 34 }}
            style={{ x, width, marginLeft: -width / 2, transformOrigin: above ? "50% 100%" : "50% 0%" }}
            className={cn(
              "absolute left-1/2 z-50 block font-normal whitespace-normal no-underline",
              above ? "bottom-full pb-2.5" : "top-full pt-2.5",
            )}
          >
            <span className="block rounded-xl border border-border bg-popover p-1.5 text-start shadow-lg">
              <img
                src={preview.image}
                alt=""
                draggable={false}
                className="block aspect-[16/10] w-full rounded-md bg-muted object-cover"
              />
              <span className="flex flex-col gap-0.5 px-1.5 pt-2 pb-1">
                <span className="truncate text-sm leading-5 font-medium text-foreground">{preview.title}</span>
                {preview.description != null && (
                  <span className="line-clamp-2 text-xs leading-4 text-muted-foreground">{preview.description}</span>
                )}
                <span className="mt-0.5 truncate text-xs leading-4 text-muted-foreground">{hostOf(href)}</span>
              </span>
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </a>
  );
}

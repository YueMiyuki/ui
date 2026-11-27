"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { MorphIcon, type MorphShapes } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export type SpeedDialDirection = "up" | "down" | "left" | "right";
export type SpeedDialTone = "default" | "destructive";

export interface SpeedDialProps extends Omit<ComponentProps<"div">, "children"> {
  direction?: SpeedDialDirection;
  arc?: [fromDegrees: number, toDegrees: number];
  radius?: number;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  icon?: ReactNode;
  labels?: "hover" | "always";
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export interface SpeedDialActionProps {
  icon: ReactNode;
  label: string;
  onAction?: () => void;
  tone?: SpeedDialTone;
  className?: string;
}

type Side = "top" | "bottom" | "left" | "right" | "top-end" | "top-start" | "bottom-end" | "bottom-start";

interface DialContextValue {
  open: boolean;
  reduce: boolean;
  all: boolean;
  choose: (onAction?: () => void) => void;
}

interface SlotContextValue {
  index: number;
  count: number;
  x: number;
  y: number;
  side: Side;
}

const DialContext = createContext<DialContextValue | null>(null);
const SlotContext = createContext<SlotContextValue | null>(null);

const SIZE = 48;
const ACTION = 40;
const SPACING = 48;
const FIRST = SIZE / 2 + 12 + ACTION / 2;

const PLUS: MorphShapes = {
  closed: { paths: ["M12 5L12 19M5 12L19 12"], rotate: 0 },
  open: { paths: ["M12 6.25L12 17.75M6.25 12L17.75 12"], rotate: 45 },
};

const STRAIGHT: Record<SpeedDialDirection, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const FILL = { type: "spring", stiffness: 500, damping: 30 } as const;

function layout(count: number, direction: SpeedDialDirection, arc: [number, number] | undefined, radius: number) {
  const out: { x: number; y: number; side: Side }[] = [];
  if (arc) {
    const [from, to] = arc;
    const step = count > 1 ? (to - from) / (count - 1) : 0;
    let lean = 0;
    for (let i = 0; i < count; i++) lean += Math.cos(((count > 1 ? from + step * i : (from + to) / 2) * Math.PI) / 180);
    const tail = lean < -0.5 ? "-end" : lean > 0.5 ? "-start" : "";
    const half = (Math.abs(step) * Math.PI) / 360;
    const r =
      count > 1 && half > 0 ? Math.max(radius, (ACTION + 8) / (2 * Math.sin(Math.min(half, Math.PI / 2)))) : radius;
    for (let i = 0; i < count; i++) {
      const deg = count > 1 ? from + step * i : (from + to) / 2;
      const a = (deg * Math.PI) / 180;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      const side = (Math.abs(cx) >= 0.45 ? (cx < 0 ? "left" : "right") : `${sy > 0 ? "top" : "bottom"}${tail}`) as Side;
      out.push({ x: r * cx, y: -r * sy, side });
    }
    return out;
  }
  const [ux, uy] = STRAIGHT[direction];
  for (let i = 0; i < count; i++) {
    const d = FIRST + i * SPACING;
    const side: Side = uy !== 0 ? "left" : i % 2 === 0 ? "top" : "bottom";
    out.push({ x: ux * d, y: uy * d, side });
  }
  return out;
}

export function SpeedDial({
  direction = "up",
  arc,
  radius = 72,
  isOpen,
  defaultOpen = false,
  onOpenChange,
  icon,
  labels = "hover",
  className,
  children,
  onKeyDown,
  "aria-label": ariaLabel = "Actions",
  ...props
}: SpeedDialProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = isOpen ?? own;
  const reduce = useReducedMotion() === true;
  const [touch, setTouch] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const keyed = useRef(false);
  const pointer = useRef("mouse");
  const menuId = useId();

  const actions = Children.toArray(children).filter(isValidElement);
  const spots = layout(actions.length, direction, arc, radius);

  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (isOpen === undefined) setOwn(next);
    onOpenChange?.(next);
  };

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  const closeAndReturn = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open || !focusFirst.current) return;
    focusFirst.current = false;
    items()[0]?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root || root.contains(event.target as Node)) return;
      const inside = root.contains(document.activeElement);
      if (isOpen === undefined) setOwn(false);
      onOpenChange?.(false);
      if (!inside) return;
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!active || active === document.body || root.contains(active)) {
          triggerRef.current?.focus({ preventScroll: true });
        }
      });
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, isOpen, onOpenChange]);

  const forward = (() => {
    if (spots.length < 2) {
      const [ux, uy] = STRAIGHT[direction];
      return [ux, uy];
    }
    const a = spots[0];
    const b = spots[spots.length - 1];
    return [b.x - a.x, b.y - a.y];
  })();

  const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeAndReturn();
      return;
    }
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0 || !open) return;
    const n = list.length;
    const keys: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    let next = -1;
    if (event.key in keys) {
      const [kx, ky] = keys[event.key];
      const dot = kx * forward[0] + ky * forward[1];
      const ahead = Math.abs(dot) > 1e-6 ? dot > 0 : event.key === "ArrowDown" || event.key === "ArrowRight";
      next = (i + (ahead ? 1 : -1) + n) % n;
    } else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = n - 1;
    else if (event.key === "Tab") {
      event.preventDefault();
      closeAndReturn();
      return;
    }
    if (next < 0) return;
    event.preventDefault();
    list[next]?.focus({ preventScroll: true });
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") keyed.current = true;
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight")
      return;
    event.preventDefault();
    pointer.current = "keyboard";
    setTouch(false);
    if (open) items()[0]?.focus({ preventScroll: true });
    else {
      focusFirst.current = true;
      setOpen(true);
    }
  };

  const choose = (onAction?: () => void) => {
    closeAndReturn();
    onAction?.();
  };

  return (
    <div
      {...props}
      ref={rootRef}
      onKeyDown={onRootKeyDown}
      className={cn("relative inline-flex size-12 shrink-0", className)}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onPointerDown={(event) => {
          pointer.current = event.pointerType;
        }}
        onClick={() => {
          const keyboard = keyed.current;
          keyed.current = false;
          setTouch(!keyboard && pointer.current === "touch");
          if (!open && keyboard) focusFirst.current = true;
          setOpen(!open);
          pointer.current = "mouse";
        }}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          "relative z-20 inline-flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none",
          "transition-[transform,background-color,box-shadow] duration-150 ease-settle hover:bg-primary/90 active:scale-[0.96]",
          "focus-visible:ring-[3px] focus-visible:ring-ring [-webkit-tap-highlight-color:transparent]",
        )}
      >
        {icon != null ? (
          <motion.span
            aria-hidden="true"
            className="inline-flex [&_svg]:size-5"
            initial={false}
            animate={{ rotate: open ? 45 : 0 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
          >
            {icon}
          </motion.span>
        ) : (
          <MorphIcon shapes={PLUS} shape={open ? "open" : "closed"} size={22} strokeWidth={2} />
        )}
      </button>
      <DialContext value={{ open, reduce, all: touch || labels === "always", choose }}>
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={ariaLabel}
          aria-orientation={Math.abs(forward[0]) > Math.abs(forward[1]) ? "horizontal" : "vertical"}
          inert={!open}
          className="absolute inset-0 z-10"
        >
          {actions.map((action, i) => {
            const spot = spots[i];
            return (
              <SlotContext
                key={action.key ?? i}
                value={{ index: i, count: actions.length, x: spot.x, y: spot.y, side: spot.side }}
              >
                {action}
              </SlotContext>
            );
          })}
        </div>
      </DialContext>
    </div>
  );
}

const tagPlace: Record<Side, string> = {
  left: "right-full top-1/2 mr-2.5 -translate-y-1/2",
  right: "left-full top-1/2 ml-2.5 -translate-y-1/2",
  top: "bottom-full left-1/2 mb-2.5 -translate-x-1/2",
  bottom: "top-full left-1/2 mt-2.5 -translate-x-1/2",
  "top-end": "bottom-full right-0 mb-2.5",
  "top-start": "bottom-full left-0 mb-2.5",
  "bottom-end": "top-full right-0 mt-2.5",
  "bottom-start": "top-full left-0 mt-2.5",
};

const tagRest: Record<Side, string> = {
  left: "origin-right translate-x-1",
  right: "origin-left -translate-x-1",
  top: "origin-bottom translate-y-1",
  bottom: "origin-top -translate-y-1",
  "top-end": "origin-bottom-right translate-y-1",
  "top-start": "origin-bottom-left translate-y-1",
  "bottom-end": "origin-top-right -translate-y-1",
  "bottom-start": "origin-top-left -translate-y-1",
};

const TAG_ON = "translate-x-0 translate-y-0 scale-100 opacity-100 duration-200";
const TAG_HOVER =
  "group-hover/action:translate-x-0 group-hover/action:translate-y-0 group-hover/action:scale-100 group-hover/action:opacity-100 group-hover/action:duration-200";
const TAG_FOCUS =
  "group-has-[:focus-visible]/action:translate-x-0 group-has-[:focus-visible]/action:translate-y-0 group-has-[:focus-visible]/action:scale-100 group-has-[:focus-visible]/action:opacity-100 group-has-[:focus-visible]/action:duration-200";

export function SpeedDialAction({ icon, label, onAction, tone = "default", className }: SpeedDialActionProps) {
  const dial = useContext(DialContext);
  const slot = useContext(SlotContext);
  if (!dial || !slot) return null;
  const { open, reduce, all } = dial;
  const { index, count, x, y, side } = slot;

  const shown = reduce
    ? { x, y, scale: 1, opacity: 1, transition: { duration: 0.14 } }
    : {
        x,
        y,
        scale: 1,
        opacity: 1,
        transition: { ...FILL, delay: index * 0.035, opacity: { duration: 0.1, delay: index * 0.035 } },
      };
  const hidden = reduce
    ? { x, y, scale: 1, opacity: 0, transition: { duration: 0.12 } }
    : {
        x: 0,
        y: 0,
        scale: 0.4,
        opacity: 0,
        transition: {
          duration: 0.16,
          ease: [0.4, 0, 1, 1] as const,
          delay: (count - 1 - index) * 0.02,
          opacity: { duration: 0.08, delay: (count - 1 - index) * 0.02 + 0.08 },
        },
      };

  return (
    <motion.div
      className="group/action pointer-events-auto absolute top-1 left-1 size-10"
      initial={false}
      animate={open ? shown : hidden}
    >
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        aria-label={label}
        onClick={() => dial.choose(onAction)}
        className={cn(
          "inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-card shadow-md outline-none",
          "transition-[transform,background-color,color] duration-150 ease-settle active:scale-[0.94]",
          "focus-visible:ring-[3px] focus-visible:ring-ring [-webkit-tap-highlight-color:transparent] [&_svg]:size-[18px]",
          tone === "destructive"
            ? "text-destructive hover:bg-destructive-soft hover:text-destructive-strong"
            : "text-foreground hover:bg-accent",
          className,
        )}
      >
        <span aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      </button>
      <span aria-hidden="true" className={cn("pointer-events-none absolute flex", tagPlace[side])}>
        <span
          className={cn(
            "rounded-md bg-primary px-2 py-1 text-xs font-medium whitespace-nowrap text-primary-foreground shadow-md",
            "scale-[0.96] opacity-0 transition-[opacity,translate,scale] duration-120 ease-settle motion-reduce:transition-opacity",
            tagRest[side],
            open && (all ? TAG_ON : [TAG_HOVER, TAG_FOCUS]),
          )}
        >
          {label}
        </span>
      </span>
    </motion.div>
  );
}

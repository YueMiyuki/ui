"use client";

import {
  AnimatePresence,
  animate,
  type MotionValue,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  createContext,
  type Dispatch,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type SetStateAction,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "react-aria-components";
import { cn } from "@/lib/utils";

export type SwipeActionTone = "neutral" | "brand" | "destructive";

export interface SwipeAction {
  id: string;
  label: string;
  icon?: ReactNode;
  tone?: SwipeActionTone;
  announcement?: string;
  onAction?: () => void;
}

type Side = "leading" | "trailing";

interface Gesture {
  pointer: number;
  sx: number;
  sy: number;
  k: number;
  base: number;
  drag: boolean;
  wasOpen: boolean;
  samples: { t: number; x: number }[];
}

const SLOT = 72;
const FLING = 420;
const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const TAKE = { type: "spring", stiffness: 560, damping: 36 } as const;
const COLLAPSE = { duration: 0.26, ease: [0.22, 1, 0.36, 1] } as const;

const tones: Record<SwipeActionTone, string> = {
  neutral: "bg-muted-foreground text-background",
  brand: "bg-brand text-brand-foreground",
  destructive: "bg-destructive text-destructive-foreground",
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const ListContext = createContext<{
  openId: string | null;
  setOpenId: Dispatch<SetStateAction<string | null>>;
  announce: (text: string) => void;
} | null>(null);

function summary(el: HTMLElement | null) {
  const text = (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= 72) return text;
  const cut = text.slice(0, 72);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 40))}…`;
}

export interface SwipeListProps extends HTMLAttributes<HTMLUListElement> {
  ref?: Ref<HTMLUListElement>;
}

export function SwipeList({ className, children, ref, ...props }: SwipeListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const announce = (text: string) => setMessage((m) => (m === text ? `${text}\u00a0` : text));
  return (
    <>
      <ul
        tabIndex={-1}
        {...props}
        ref={ref}
        className={cn(
          "flex flex-col divide-y divide-border overflow-clip rounded-xl border border-border bg-card shadow-sm outline-none",
          "focus-visible:ring-[3px] focus-visible:ring-ring",
          className,
        )}
      >
        <ListContext value={{ openId, setOpenId, announce }}>
          <AnimatePresence initial={false}>{children}</AnimatePresence>
        </ListContext>
      </ul>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {message}
      </span>
    </>
  );
}

interface PanelProps {
  action: SwipeAction;
  side: Side;
  index: number;
  count: number;
  sweeps: boolean;
  x: MotionValue<number>;
  width: MotionValue<number>;
  take: MotionValue<number>;
  pulse: MotionValue<number>;
  onPress: () => void;
  onFocus: () => void;
  onBlur: (next: Element | null) => void;
}

function Panel({ action, side, index, count, sweeps, x, width, take, pulse, onPress, onFocus, onBlur }: PanelProps) {
  const trailing = side === "trailing";
  const geometry = (xv: number, W: number, t: number) => {
    const u = Math.max(0, trailing ? -xv : xv);
    const w = Math.max(SLOT, u / count);
    if (!trailing) return { edge: (count - index) * w - W, center: -(w / 2 - SLOT / 2) };
    const slot = W - (count - index) * w;
    const edge = sweeps ? slot + (W - u - slot) * t : slot;
    const mid = sweeps ? slot + w / 2 + (W - u + SLOT / 2 - slot - w / 2) * t : slot + w / 2;
    return { edge, center: mid - edge - SLOT / 2 };
  };
  const edge = useTransform([x, width, take], ([xv, W, t]: number[]) => geometry(xv, W, t).edge);
  const center = useTransform([x, width, take], ([xv, W, t]: number[]) => geometry(xv, W, t).center);
  const reveal = useTransform(x, (xv) => {
    const u = Math.max(0, trailing ? -xv : xv);
    return clamp((u - (count - 1 - index) * SLOT) / SLOT, 0, 1);
  });
  const scale = useTransform([reveal, pulse], ([p, s]: number[]) => (0.6 + 0.4 * p) * (sweeps ? s : 1));
  const opacity = useTransform(reveal, (p) => clamp(p * 2 - 1, 0, 1));

  return (
    <motion.div className="absolute inset-y-0 left-0 w-full" style={{ x: edge, zIndex: index + 1 }}>
      <Button
        onPress={onPress}
        onFocus={onFocus}
        onBlur={(e) => onBlur(e.relatedTarget as Element | null)}
        className={cn("group/action absolute inset-0 cursor-default outline-none", tones[action.tone ?? "neutral"])}
      >
        <motion.span
          className={cn(
            "absolute inset-y-1.5 flex w-[72px] flex-col items-center justify-center gap-1 rounded-lg",
            "group-data-[focus-visible]/action:ring-2 group-data-[focus-visible]/action:ring-current",
            trailing ? "left-0" : "right-0",
          )}
          style={{ x: center }}
        >
          <motion.span aria-hidden="true" className="flex [&_svg]:size-5 [&_svg]:shrink-0" style={{ scale }}>
            {action.icon}
          </motion.span>
          <motion.span className="text-[11px] leading-none font-medium whitespace-nowrap" style={{ opacity }}>
            {action.label}
          </motion.span>
        </motion.span>
      </Button>
    </motion.div>
  );
}

export interface SwipeRowProps
  extends Omit<
    HTMLAttributes<HTMLLIElement>,
    "children" | "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"
  > {
  actions?: SwipeAction[];
  leadingActions?: SwipeAction[];
  fullSwipe?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
  ref?: Ref<HTMLLIElement>;
}

export function SwipeRow({
  actions = [],
  leadingActions = [],
  fullSwipe = true,
  onOpenChange,
  className,
  children,
  ref,
  ...props
}: SwipeRowProps) {
  const list = useContext(ListContext);
  const id = useId();
  const reduce = useReducedMotion() === true;
  const present = useIsPresent();
  const item = useRef<HTMLLIElement | null>(null);
  const acted = useRef<SwipeAction | null>(null);
  const left = useRef(false);
  const x = useMotionValue(0);
  const width = useMotionValue(0);
  const take = useMotionValue(0);
  const pulse = useMotionValue(1);
  const [open, setOpen] = useState<Side | null>(null);
  const [armed, setArmed] = useState(false);
  const [done, setDone] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const armedRef = useRef(false);
  const suppress = useRef(false);
  const restore = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reported = useRef<boolean | null>(null);
  const leadingShown = useTransform(x, (v) => (v > 0.5 ? 1 : 0));
  const trailingShown = useTransform(x, (v) => (v < -0.5 ? 1 : 0));
  const openId = list?.openId ?? null;
  const T = actions.length * SLOT;
  const L = leadingActions.length * SLOT;
  const sweeps = fullSwipe && actions.length > 0;

  const glide = (to: number, velocity = 0) => {
    if (reduce) x.jump(to);
    else animate(x, to, { ...SETTLE, velocity: clamp(velocity, -2400, 2400) });
  };

  const arm = (next: boolean) => {
    if (armedRef.current === next) return;
    armedRef.current = next;
    setArmed(next);
  };

  const show = (next: Side | null, velocity = 0) => {
    setOpen(next);
    if (next) list?.setOpenId(id);
    else list?.setOpenId((current) => (current === id ? null : current));
    glide(next === "trailing" ? -T : next === "leading" ? L : 0, velocity);
  };

  const sweep = () => {
    const action = actions[actions.length - 1];
    if (!action || done) return;
    arm(true);
    setDone(true);
    setOpen("trailing");
    list?.setOpenId(id);
    const finish = () => {
      run(action);
      restore.current = setTimeout(() => {
        setDone(false);
        arm(false);
        show(null);
      }, 700);
    };
    const W = width.get();
    if (reduce) {
      x.jump(-W);
      finish();
    } else {
      animate(x, -W, { duration: 0.2, ease: [0.4, 0, 0.2, 1] }).then(finish);
    }
  };

  function run(action: SwipeAction) {
    acted.current = action;
    if (action.announcement) list?.announce(action.announcement);
    action.onAction?.();
  }

  const api = useRef({ show, x });
  useLayoutEffect(() => {
    api.current = { show, x };
  });

  useEffect(() => () => clearTimeout(restore.current), []);

  useLayoutEffect(() => {
    if (present || left.current) return;
    left.current = true;
    const li = item.current;
    const action = acted.current;
    if (action && !action.announcement) list?.announce(`${action.label}: ${summary(contentRef.current)}`);
    if (!li?.contains(document.activeElement)) return;
    const live = (el: Element | null) => el instanceof HTMLLIElement && !el.hasAttribute("data-leaving");
    let target: Element | null = li.nextElementSibling;
    while (target && !live(target)) target = target.nextElementSibling;
    if (!target) {
      target = li.previousElementSibling;
      while (target && !live(target)) target = target.previousElementSibling;
    }
    const content = target?.querySelector<HTMLElement>("[data-swipe-content]");
    (content ?? li.parentElement)?.focus({ preventScroll: true });
  }, [present, list]);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    width.set(row.offsetWidth);
    const ro = new ResizeObserver(() => width.set(row.offsetWidth));
    ro.observe(row);
    return () => ro.disconnect();
  }, [width]);

  useEffect(() => {
    if (openId === null || openId === id || gesture.current?.drag) return;
    if (api.current.x.get() !== 0) api.current.show(null);
  }, [openId, id]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!rowRef.current?.contains(e.target as Node)) api.current.show(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  useEffect(() => {
    const isOpen = open !== null;
    if (reported.current === null) {
      reported.current = isOpen;
      return;
    }
    if (reported.current === isOpen) return;
    reported.current = isOpen;
    onOpenChange?.(isOpen);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (reduce) {
      take.jump(armed ? 1 : 0);
      return;
    }
    animate(take, armed ? 1 : 0, TAKE);
    if (armed) animate(pulse, [1, 1.24, 1], { duration: 0.32, ease: "easeOut" });
  }, [armed, reduce, take, pulse]);

  const shape = (raw: number) => {
    if (raw < 0) {
      const d = -raw;
      return -(d <= T ? d : T + (d - T) / 3);
    }
    return raw <= L ? raw : L + (raw - L) / 3;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (done || e.button !== 0 || !e.isPrimary) return;
    const row = rowRef.current;
    if (!row) return;
    const k = row.offsetWidth > 0 ? row.getBoundingClientRect().width / row.offsetWidth : 1;
    gesture.current = {
      pointer: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      k: k || 1,
      base: 0,
      drag: false,
      wasOpen: open !== null,
      samples: [],
    };
    suppress.current = false;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    if (!g.drag) {
      const dx = (e.clientX - g.sx) / g.k;
      const dy = (e.clientY - g.sy) / g.k;
      if (Math.abs(dx) >= 8 && Math.abs(dx) > Math.abs(dy)) {
        g.drag = true;
        g.sx += Math.sign(dx) * 8 * g.k;
        x.stop();
        g.base = x.get();
        e.currentTarget.setPointerCapture(e.pointerId);
        suppress.current = true;
        list?.setOpenId(id);
      } else {
        if (Math.abs(dy) >= 8) gesture.current = null;
        return;
      }
    }
    const raw = g.base + (e.clientX - g.sx) / g.k;
    g.samples.push({ t: e.timeStamp, x: raw });
    while (g.samples.length > 2 && e.timeStamp - g.samples[0].t > 100) g.samples.shift();
    x.set(shape(raw));
    arm(sweeps && -raw >= 0.6 * width.get());
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    gesture.current = null;
    if (!g.drag) {
      if (g.wasOpen && e.type === "pointerup") {
        suppress.current = true;
        show(null);
      }
      return;
    }
    if (armedRef.current && e.type !== "pointercancel") {
      sweep();
      return;
    }
    arm(false);
    const s = g.samples;
    const a = s[0];
    const b = s[s.length - 1];
    const dt = a && b ? (b.t - a.t) / 1000 : 0;
    const v = dt > 0.01 ? (b.x - a.x) / dt : 0;
    const pos = x.get();
    let next: Side | null = null;
    if (pos < 0 && T > 0) next = v < -FLING || (v <= FLING && -pos > 0.4 * T) ? "trailing" : null;
    else if (pos > 0 && L > 0) next = v > FLING || (v >= -FLING && pos > 0.4 * L) ? "leading" : null;
    show(next, v);
  };

  const press = (action: SwipeAction, side: Side, index: number) => {
    if (done) return;
    if (sweeps && side === "trailing" && index === actions.length - 1) {
      sweep();
      return;
    }
    run(action);
    show(null);
    contentRef.current?.focus({ preventScroll: true });
  };

  const onActionsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || !open || done) return;
    e.stopPropagation();
    show(null);
    contentRef.current?.focus({ preventScroll: true });
  };

  const panel = (side: Side, items: SwipeAction[]) =>
    items.map((action, index) => (
      <Panel
        key={action.id}
        action={action}
        side={side}
        index={index}
        count={items.length}
        sweeps={sweeps && side === "trailing" && index === items.length - 1}
        x={x}
        width={width}
        take={take}
        pulse={pulse}
        onPress={() => press(action, side, index)}
        onFocus={() => {
          if (!done && open !== side) show(side);
        }}
        onBlur={(next) => {
          if (next && actionsRef.current?.contains(next)) return;
          if (!gesture.current && !done) show(null);
        }}
      />
    ));

  return (
    <motion.li
      {...props}
      ref={(el: HTMLLIElement | null) => {
        item.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      data-leaving={present ? undefined : ""}
      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={reduce ? { opacity: 0, transition: { duration: 0.12 } } : { height: 0, transition: COLLAPSE }}
      transition={COLLAPSE}
      data-open={open ?? undefined}
      className={cn("relative overflow-clip", className)}
    >
      <div ref={rowRef} className="relative">
        <motion.div
          ref={contentRef}
          tabIndex={-1}
          data-swipe-content=""
          className={cn(
            "relative z-20 touch-pan-y bg-card shadow-sm outline-none select-none [-webkit-touch-callout:none]",
            "focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
          )}
          style={{ x }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onClickCapture={(e) => {
            if (!suppress.current) return;
            suppress.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {children}
        </motion.div>
        <div ref={actionsRef} className="absolute inset-0 z-0 overflow-clip" onKeyDown={onActionsKeyDown}>
          <motion.div className="absolute inset-0" style={{ opacity: leadingShown }}>
            {panel("leading", leadingActions)}
          </motion.div>
          <motion.div className="absolute inset-0" style={{ opacity: trailingShown }}>
            {panel("trailing", actions)}
          </motion.div>
        </div>
      </div>
    </motion.li>
  );
}

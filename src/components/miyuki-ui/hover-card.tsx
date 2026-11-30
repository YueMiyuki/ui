"use client";

import {
  type CSSProperties,
  createContext,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Popover as AriaPopover, OverlayArrow, type Placement } from "react-aria-components";
import { joinBoxes, useForgivingEdge, usePointerLanding } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const keyframes = `
@keyframes miyuki-hover-card-in {
  from { opacity: 0; transform: translate(var(--miyuki-hover-card-x, 0), var(--miyuki-hover-card-y, 0)) scale(0.96); }
}
@keyframes miyuki-hover-card-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-hover-card-fade-in { from { opacity: 0; } }
@keyframes miyuki-hover-card-fade-out { to { opacity: 0; } }
`;

const alignedOrigin = {
  start:
    "[--miyuki-hover-card-ox:min(calc(var(--trigger-width)/2),100%)] [&[dir=rtl]]:[--miyuki-hover-card-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
  end: "[--miyuki-hover-card-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))] [&[dir=rtl]]:[--miyuki-hover-card-ox:min(calc(var(--trigger-width)/2),100%)]",
  left: "[--miyuki-hover-card-ox:min(calc(var(--trigger-width)/2),100%)]",
  right: "[--miyuki-hover-card-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
};

function originStyles(placement: string) {
  const [side, align = ""] = placement.split(" ");
  if (
    (side === "top" || side === "bottom") &&
    (align === "start" || align === "end" || align === "left" || align === "right")
  )
    return cn(
      alignedOrigin[align],
      "origin-[var(--miyuki-hover-card-ox)_var(--miyuki-hover-card-oy,0px)] data-[placement=top]:[--miyuki-hover-card-oy:100%]",
    );
  return "origin-(--trigger-anchor-point)";
}

const PEEK = "miyuki:peek";
const AIMED = 600;
const HOLD = 450;
const SLOP = 10;
const TABBABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex], [contenteditable="true"]';

const clock = () => performance.now();

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function firstTabbable(root: HTMLElement | null) {
  if (!root) return null;
  for (const el of root.querySelectorAll<HTMLElement>(TABBABLE)) {
    if (el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest("[inert]")) return el;
  }
  return null;
}

interface TriggerHandlers {
  onPointerEnter: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  onContextMenu: (e: MouseEvent<HTMLElement>) => void;
  onClick: (e: MouseEvent<HTMLElement>, link: boolean) => void;
  onFocus: (e: FocusEvent<HTMLElement>) => void;
  onBlur: (e: FocusEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
}

interface HoverCardState {
  open: boolean;
  instant: boolean;
  placement: Placement;
  trigger: RefObject<HTMLElement | null>;
  card: RefObject<HTMLElement | null>;
  triggerId: string;
  cardId: string;
  close: () => void;
  inside: (over: boolean) => void;
  handlers: TriggerHandlers;
}

const HoverCardContext = createContext<HoverCardState | null>(null);

export interface HoverCardProps {
  children?: ReactNode;
  openDelay?: number;
  forgiveness?: number;
  placement?: Placement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function HoverCard({
  children,
  openDelay = 0,
  forgiveness = 1,
  placement = "bottom",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: HoverCardProps) {
  const [own, setOwn] = useState(defaultOpen);
  const [instant, setInstant] = useState(false);
  const open = openProp ?? own;
  const live = useRef(open);
  const latest = useRef({ openDelay, onOpenChange, controlled: openProp !== undefined });
  const trigger = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const hush = useRef<number | undefined>(undefined);
  const hold = useRef<{ timer: number; x: number; y: number; fired: boolean }>({ timer: 0, x: 0, y: 0, fired: false });
  const over = useRef(false);
  const inCard = useRef(false);
  const known = useRef(true);
  const closedAt = useRef(Number.NEGATIVE_INFINITY);
  const dismissed = useRef(false);
  const quiet = useRef(false);
  const triggerId = useId();
  const cardId = useId();

  useLayoutEffect(() => {
    live.current = open;
    latest.current = { openDelay, onOpenChange, controlled: openProp !== undefined };
  });

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(hush.current);
      window.clearTimeout(hold.current.timer);
    },
    [],
  );

  const set = useCallback((next: boolean) => {
    if (live.current === next) return;
    live.current = next;
    if (!latest.current.controlled) setOwn(next);
    latest.current.onOpenChange?.(next);
  }, []);

  const show = useCallback(
    (wait: number) => {
      window.clearTimeout(timer.current);
      const go = () => {
        const el = trigger.current;
        if (!el) return;
        setInstant(false);
        set(true);
        document.dispatchEvent(new CustomEvent(PEEK, { detail: el }));
      };
      if (wait > 0)
        timer.current = window.setTimeout(() => {
          if (over.current && !dismissed.current) go();
        }, wait);
      else go();
    },
    [set],
  );

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    if (!live.current) return;
    const active = document.activeElement;
    if (active && card.current?.contains(active)) {
      quiet.current = true;
      window.clearTimeout(hush.current);
      hush.current = window.setTimeout(() => {
        quiet.current = false;
      }, 600);
    }
    set(false);
  }, [set]);

  const dismiss = useCallback(() => {
    dismissed.current = over.current;
    hide();
  }, [hide]);

  const steady = () => {
    const active = document.activeElement;
    if (!active?.matches(":focus-visible")) return false;
    return Boolean(trigger.current?.contains(active) || card.current?.contains(active));
  };

  const edge = useForgivingEdge({
    active: open,
    forgiveness,
    bodies: () => {
      const a = trigger.current?.getBoundingClientRect();
      if (!a) return [];
      const c = card.current?.getBoundingClientRect();
      return c ? [a, joinBoxes(a, c), joinBoxes(c, a)] : [a];
    },
    onLeave() {
      if (!steady()) hide();
    },
    onMove(m, inside) {
      if (inside || over.current) known.current = true;
      if (known.current) return;
      const r = trigger.current?.getBoundingClientRect();
      if (!r) return;
      const dx = clamp(m.x, r.left, r.right) - m.x;
      const dy = clamp(m.y, r.top, r.bottom) - m.y;
      if (dx * m.vx + dy * m.vy <= 0) hide();
    },
    onRest() {
      if (!known.current && !over.current) hide();
    },
  });

  usePointerLanding(trigger, {
    group: "peek",
    open,
    onLand() {
      if (live.current || dismissed.current || (!over.current && clock() - closedAt.current < AIMED)) return;
      known.current = over.current;
      edge.arm(over.current);
      show(latest.current.openDelay);
    },
  });

  useEffect(() => {
    if (!open) {
      known.current = true;
      closedAt.current = clock();
      inCard.current = false;
      return;
    }
    const other = (e: Event) => {
      if (!(e instanceof CustomEvent) || e.detail === trigger.current) return;
      setInstant(true);
      hide();
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    const outside = (e: globalThis.PointerEvent) => {
      const target = e.target instanceof Node ? e.target : null;
      if (!target || trigger.current?.contains(target) || card.current?.contains(target)) return;
      hide();
    };
    const back = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Tab" || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = trigger.current;
      if (!el || document.activeElement !== firstTabbable(card.current)) return;
      e.preventDefault();
      e.stopPropagation();
      el.focus();
    };
    document.addEventListener(PEEK, other);
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", back, true);
    return () => {
      document.removeEventListener(PEEK, other);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", back, true);
    };
  }, [open, hide, dismiss]);

  const letGo = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = 0;
  };

  const handlers: TriggerHandlers = {
    onPointerEnter(e) {
      if (e.pointerType === "touch") return;
      over.current = true;
      known.current = true;
      edge.arm(true);
    },
    onPointerLeave() {
      over.current = false;
      dismissed.current = false;
      if (!live.current) window.clearTimeout(timer.current);
    },
    onPointerDown(e) {
      if (e.pointerType !== "touch") return;
      letGo();
      hold.current.fired = false;
      hold.current.x = e.clientX;
      hold.current.y = e.clientY;
      hold.current.timer = window.setTimeout(() => {
        hold.current.timer = 0;
        hold.current.fired = true;
        show(0);
      }, HOLD);
    },
    onPointerMove(e) {
      if (!hold.current.timer) return;
      if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > SLOP) letGo();
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onContextMenu(e) {
      if (hold.current.timer || hold.current.fired) e.preventDefault();
    },
    onClick(e, link) {
      if (hold.current.fired) {
        hold.current.fired = false;
        e.preventDefault();
        return;
      }
      if (!link) show(0);
    },
    onFocus(e) {
      if (quiet.current) {
        quiet.current = false;
        return;
      }
      if (e.currentTarget.matches(":focus-visible")) show(0);
    },
    onBlur(e) {
      const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (next && card.current?.contains(next)) return;
      if (over.current || inCard.current) return;
      hide();
    },
    onKeyDown(e) {
      if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || !live.current) return;
      const first = firstTabbable(card.current);
      if (!first) return;
      e.preventDefault();
      first.focus();
    },
  };

  return (
    <HoverCardContext
      value={{
        open,
        instant,
        placement,
        trigger,
        card,
        triggerId,
        cardId,
        close: hide,
        inside: (value) => {
          inCard.current = value;
        },
        handlers,
      }}
    >
      {children}
    </HoverCardContext>
  );
}

export interface HoverCardTriggerProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  href?: string;
  target?: string;
  rel?: string;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function HoverCardTrigger({
  href,
  target,
  rel,
  children,
  className,
  ref,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onContextMenu,
  onClick,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: HoverCardTriggerProps) {
  const ctx = useContext(HoverCardContext);
  const trigger = ctx?.trigger;
  const bind = useCallback(
    (node: HTMLElement | null) => {
      if (trigger) trigger.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [trigger, ref],
  );
  const link = href !== undefined;
  const h = ctx?.handlers;
  const open = ctx?.open ?? false;
  const described = [props["aria-describedby"], open ? ctx?.cardId : undefined].filter(Boolean).join(" ");

  const shared = {
    ...props,
    ref: bind,
    id: ctx?.triggerId ?? props.id,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
    "aria-controls": open ? ctx?.cardId : undefined,
    "aria-describedby": described || undefined,
    "data-open": open || undefined,
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      onPointerEnter?.(e);
      h?.onPointerEnter(e);
    },
    onPointerLeave: (e: PointerEvent<HTMLElement>) => {
      onPointerLeave?.(e);
      h?.onPointerLeave(e);
    },
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      onPointerDown?.(e);
      if (link) h?.onPointerDown(e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      onPointerMove?.(e);
      h?.onPointerMove(e);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      onPointerUp?.(e);
      h?.onPointerUp(e);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      onPointerCancel?.(e);
      h?.onPointerCancel(e);
    },
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      onContextMenu?.(e);
      h?.onContextMenu(e);
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      onClick?.(e);
      h?.onClick(e, link);
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      onFocus?.(e);
      h?.onFocus(e);
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      onBlur?.(e);
      h?.onBlur(e);
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(e);
      h?.onKeyDown(e);
    },
    className: cn(
      "relative rounded-sm font-medium text-brand-strong underline decoration-brand/35 decoration-1 underline-offset-[3px] outline-none [-webkit-touch-callout:none]",
      "transition-[text-decoration-color,box-shadow] duration-150 ease-settle hover:decoration-brand data-[open]:decoration-brand",
      "focus-visible:ring-[3px] focus-visible:ring-ring",
      !link && "cursor-default",
      className,
    ),
  };

  if (link)
    return (
      <a {...shared} href={href} target={target} rel={rel}>
        {children}
      </a>
    );
  return (
    <button {...shared} type="button">
      {children}
    </button>
  );
}

export interface HoverCardContentProps {
  arrow?: boolean;
  offset?: number;
  crossOffset?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  ref?: Ref<HTMLElement>;
}

export function HoverCardContent({
  arrow = false,
  offset,
  crossOffset,
  className,
  style,
  children,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: HoverCardContentProps) {
  const ctx = useContext(HoverCardContext);
  const card = ctx?.card;
  const bind = useCallback(
    (node: HTMLElement | null) => {
      if (card) card.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [card, ref],
  );
  if (!ctx) return null;

  return (
    <>
      <style href="miyuki-hover-card" precedence="miyuki">
        {keyframes}
      </style>
      <AriaPopover
        ref={bind}
        trigger="HoverCard"
        triggerRef={ctx.trigger}
        isOpen={ctx.open}
        shouldSkipAnimation={ctx.instant}
        onOpenChange={(next) => {
          if (!next) ctx.close();
        }}
        isNonModal
        placement={ctx.placement}
        offset={offset ?? (arrow ? 10 : 8)}
        crossOffset={crossOffset}
        shouldCloseOnInteractOutside={(el) => !ctx.trigger.current?.contains(el)}
        style={style}
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") ctx.inside(true);
        }}
        onPointerLeave={() => ctx.inside(false)}
        className={cn(
          "w-max max-w-[min(320px,calc(100vw-24px))] rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg outline-none",
          originStyles(ctx.placement),
          "data-[placement=top]:[--miyuki-hover-card-y:4px] data-[placement=bottom]:[--miyuki-hover-card-y:-4px]",
          "data-[placement=left]:[--miyuki-hover-card-x:4px] data-[placement=right]:[--miyuki-hover-card-x:-4px]",
          "data-[entering]:animate-[miyuki-hover-card-in_200ms_cubic-bezier(0.22,1,0.36,1)]",
          "data-[exiting]:animate-[miyuki-hover-card-out_120ms_ease-in_forwards]",
          "motion-reduce:data-[entering]:animate-[miyuki-hover-card-fade-in_120ms_ease-out]",
          "motion-reduce:data-[exiting]:animate-[miyuki-hover-card-fade-out_100ms_ease-in_forwards]",
          className,
        )}
      >
        {arrow && (
          <OverlayArrow className="group/arrow data-[placement=top]:-mt-px data-[placement=bottom]:-mb-px data-[placement=left]:-ml-px data-[placement=right]:-mr-px">
            <svg
              width={16}
              height={16}
              viewBox="0 0 16 16"
              aria-hidden="true"
              className={cn(
                "block",
                "group-data-[placement=bottom]/arrow:rotate-180",
                "group-data-[placement=left]/arrow:-rotate-90",
                "group-data-[placement=right]/arrow:rotate-90",
              )}
            >
              <path d="M0 0 6.6 6.6Q8 8 9.4 6.6L16 0" fill="var(--popover)" stroke="var(--border)" strokeWidth={1} />
            </svg>
          </OverlayArrow>
        )}
        <div
          id={ctx.cardId}
          role="dialog"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? ariaLabelledby : (ariaLabelledby ?? ctx.triggerId)}
          className="outline-none"
        >
          {children}
        </div>
      </AriaPopover>
    </>
  );
}

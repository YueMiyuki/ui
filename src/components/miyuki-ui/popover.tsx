"use client";

import {
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
  composeRenderProps,
  DEFAULT_SLOT,
  Dialog,
  type DialogRenderProps,
  DialogTrigger,
  type DialogTriggerProps,
  HeadingContext,
  OverlayArrow,
  type OverlayArrowProps,
  OverlayTriggerStateContext,
  PopoverContext,
} from "react-aria-components";
import { joinBoxes, type PointerBox, useForgivingEdge, usePointerLanding } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const keyframes = `
@keyframes miyuki-popover-in {
  from { opacity: 0; transform: translate(var(--miyuki-popover-x, 0), var(--miyuki-popover-y, 0)) scale(0.96); }
}
@keyframes miyuki-popover-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-popover-fade-in { from { opacity: 0; } }
@keyframes miyuki-popover-fade-out { to { opacity: 0; } }
`;

const alignedOrigin = {
  start:
    "[--miyuki-popover-ox:min(calc(var(--trigger-width)/2),100%)] [&[dir=rtl]]:[--miyuki-popover-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
  end: "[--miyuki-popover-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))] [&[dir=rtl]]:[--miyuki-popover-ox:min(calc(var(--trigger-width)/2),100%)]",
  left: "[--miyuki-popover-ox:min(calc(var(--trigger-width)/2),100%)]",
  right: "[--miyuki-popover-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
};

function originStyles(placement: string) {
  const [side, align = ""] = placement.split(" ");
  if (
    (side === "top" || side === "bottom") &&
    (align === "start" || align === "end" || align === "left" || align === "right")
  )
    return cn(
      alignedOrigin[align],
      "origin-[var(--miyuki-popover-ox)_var(--miyuki-popover-oy,0px)] data-[placement=top]:[--miyuki-popover-oy:100%]",
    );
  return "origin-(--trigger-anchor-point)";
}

const GUARD = 400;

const clock = () => performance.now();

type Via = "pointer" | "press";

interface Landing {
  panel: RefObject<HTMLElement | null>;
  trigger: RefObject<Element | null>;
  inside: RefObject<Event | null>;
  extras: Set<Element>;
  via: Via;
  id?: string;
}

const LandingContext = createContext<Landing | null>(null);

let shown: RefObject<() => void> | null = null;

export interface PopoverTriggerProps extends DialogTriggerProps {
  openOn?: "press" | "landing";
}

export function PopoverTrigger({ openOn = "press", ...props }: PopoverTriggerProps) {
  if (openOn === "landing") return <LandingTrigger {...props} />;
  return <DialogTrigger {...props} />;
}

function LandingTrigger({ isOpen, defaultOpen = false, onOpenChange, children, ...props }: DialogTriggerProps) {
  const [own, setOwn] = useState(defaultOpen);
  const [via, setVia] = useState<Via>("press");
  const openedAt = useRef(0);
  const panel = useRef<HTMLElement | null>(null);
  const over = useRef(false);
  const dismissed = useRef(false);
  const open = isOpen ?? own;

  const set = (next: boolean, how: Via = via) => {
    if (next) {
      openedAt.current = clock();
      setVia(how);
    }
    if (isOpen === undefined) setOwn(next);
    onOpenChange?.(next);
  };

  return (
    <DialogTrigger
      {...props}
      isOpen={open}
      onOpenChange={(next) => {
        if (!next && via === "pointer" && clock() - openedAt.current < GUARD) return;
        if (!next) dismissed.current = over.current;
        set(next, "press");
      }}
    >
      <Lander open={open} via={via} panel={panel} over={over} dismissed={dismissed} set={set}>
        {children}
      </Lander>
    </DialogTrigger>
  );
}

function Lander({
  open,
  via,
  panel,
  over,
  dismissed,
  set,
  children,
}: {
  open: boolean;
  via: Via;
  panel: RefObject<HTMLElement | null>;
  over: RefObject<boolean>;
  dismissed: RefObject<boolean>;
  set: (next: boolean, how?: Via) => void;
  children: ReactNode;
}) {
  const context = useContext(PopoverContext) as { triggerRef?: RefObject<Element | null>; id?: string } | null;
  const spare = useRef<Element | null>(null);
  const trigger = context?.triggerRef ?? spare;
  const pressedAt = useRef(Number.NEGATIVE_INFINITY);
  const inside = useRef<Event | null>(null);
  const [extras] = useState(() => new Set<Element>());
  const close = useRef(() => set(false));
  useEffect(() => {
    close.current = () => set(false);
  });

  const { arm } = useForgivingEdge({
    active: open,
    bodies: () => {
      const t = trigger.current?.getBoundingClientRect();
      if (!t) return [];
      const list: PointerBox[] = [t];
      const p = panel.current?.getBoundingClientRect();
      if (p) list.push(joinBoxes(t, p));
      for (const el of extras) {
        if (el.isConnected) list.push(el.getBoundingClientRect());
        else extras.delete(el);
      }
      return list;
    },
    onLeave: () => close.current(),
  });

  useEffect(() => {
    const el = trigger.current;
    if (!el) return;
    const enter = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType !== "touch") over.current = true;
    };
    const leave = () => {
      over.current = false;
      dismissed.current = false;
    };
    const down = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType !== "touch") pressedAt.current = clock();
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", down);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", down);
    };
  }, [trigger, over, dismissed]);

  useEffect(() => {
    if (!open) {
      extras.clear();
      return;
    }
    if (clock() - pressedAt.current < 1000) arm(true);
    if (shown && shown !== close) shown.current();
    shown = close;
    return () => {
      if (shown === close) shown = null;
    };
  }, [open, extras]);

  useEffect(() => {
    if (!open) return;
    let timer = 0;
    const outside = (e: Event) => {
      const target = e.target instanceof Node ? e.target : null;
      if (!target || trigger.current?.contains(target) || panel.current?.contains(target)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (inside.current !== e) close.current();
      });
    };
    document.addEventListener("pointerdown", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.clearTimeout(timer);
    };
  }, [open, trigger, panel]);

  useEffect(() => {
    if (!open || via !== "pointer") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      dismissed.current = over.current;
      close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, via, over, dismissed]);

  usePointerLanding(trigger, {
    open,
    onLand() {
      if (open || dismissed.current) return;
      arm(true);
      set(true, "pointer");
    },
  });

  return <LandingContext value={{ panel, trigger, inside, extras, via, id: context?.id }}>{children}</LandingContext>;
}

export interface PopoverProps extends Omit<AriaPopoverProps, "children"> {
  children?: ReactNode | ((opts: DialogRenderProps) => ReactNode);
  "aria-label"?: string;
  ref?: Ref<HTMLElement>;
}

const plainHeading = { slots: { [DEFAULT_SLOT]: {}, title: { level: 2 } } };

export function Popover({
  children,
  className,
  placement = "bottom",
  offset = 10,
  "aria-label": ariaLabel,
  isNonModal,
  shouldCloseOnInteractOutside,
  onPointerDownCapture,
  onPointerOverCapture,
  ref,
  ...props
}: PopoverProps) {
  const landing = useContext(LandingContext);
  const state = useContext(OverlayTriggerStateContext);
  const panel = landing?.panel;
  const merged = useCallback(
    (node: HTMLElement | null) => {
      if (panel) panel.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [panel, ref],
  );
  const close = state?.close;
  return (
    <>
      <style href="miyuki-popover" precedence="miyuki">
        {keyframes}
      </style>
      <AriaPopover
        {...props}
        ref={landing ? merged : ref}
        isNonModal={landing ? true : isNonModal}
        onPointerDownCapture={(e) => {
          onPointerDownCapture?.(e);
          if (landing) landing.inside.current = e.nativeEvent;
        }}
        onPointerOverCapture={(e) => {
          onPointerOverCapture?.(e);
          if (!landing || !(e.target instanceof Element) || landing.panel.current?.contains(e.target)) return;
          landing.extras.add(e.target.closest("[data-trigger]") ?? e.target);
        }}
        shouldCloseOnInteractOutside={
          landing
            ? (el) => !landing.trigger.current?.contains(el) && (shouldCloseOnInteractOutside?.(el) ?? true)
            : shouldCloseOnInteractOutside
        }
        placement={placement}
        offset={offset}
        className={composeRenderProps(className, (cls) =>
          cn(
            "w-max max-w-[min(320px,calc(100vw-24px))] rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg outline-none",
            originStyles(placement),
            "data-[placement=top]:[--miyuki-popover-y:4px] data-[placement=bottom]:[--miyuki-popover-y:-4px]",
            "data-[placement=left]:[--miyuki-popover-x:4px] data-[placement=right]:[--miyuki-popover-x:-4px]",
            "data-[entering]:animate-[miyuki-popover-in_200ms_cubic-bezier(0.22,1,0.36,1)]",
            "data-[exiting]:animate-[miyuki-popover-out_120ms_ease-in_forwards]",
            "motion-reduce:data-[entering]:animate-[miyuki-popover-fade-in_120ms_ease-out]",
            "motion-reduce:data-[exiting]:animate-[miyuki-popover-fade-out_100ms_ease-in_forwards]",
            cls,
          ),
        )}
      >
        {landing?.via === "pointer" ? (
          <HeadingContext value={plainHeading}>
            <div id={landing.id} className="outline-none">
              {typeof children === "function" ? children({ close: () => close?.() }) : children}
            </div>
          </HeadingContext>
        ) : (
          <Dialog aria-label={ariaLabel} className="outline-none">
            {children}
          </Dialog>
        )}
      </AriaPopover>
    </>
  );
}

export type PopoverArrowProps = Omit<OverlayArrowProps, "children">;

export function PopoverArrow({ className, ...props }: PopoverArrowProps) {
  return (
    <OverlayArrow
      {...props}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/arrow",
          "data-[placement=top]:-mt-px data-[placement=bottom]:-mb-px data-[placement=left]:-ml-px data-[placement=right]:-mr-px",
          cls,
        ),
      )}
    >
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
  );
}

"use client";

import { type ReactNode, type Ref, type RefObject, useContext, useEffect, useRef } from "react";
import {
  Tooltip as AriaTooltip,
  type TooltipProps as AriaTooltipProps,
  TooltipTrigger as AriaTooltipTrigger,
  composeRenderProps,
  OverlayArrow,
  TooltipContext,
  type TooltipTriggerComponentProps,
  TooltipTriggerStateContext,
} from "react-aria-components";
import { useForgivingEdge, usePointerLanding } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const keyframes = `
@keyframes miyuki-tooltip-in {
  from { opacity: 0; transform: translate(var(--miyuki-tooltip-x, 0), var(--miyuki-tooltip-y, 0)) scale(0.96); }
}
@keyframes miyuki-tooltip-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-tooltip-fade-in { from { opacity: 0; } }
@keyframes miyuki-tooltip-fade-out { to { opacity: 0; } }
`;

const FORGIVENESS = 0.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface TooltipTriggerProps extends TooltipTriggerComponentProps {
  delay?: number;
  openOn?: "landing" | "delay";
}

export function TooltipTrigger({ delay = 500, openOn = "landing", ...props }: TooltipTriggerProps) {
  if (openOn === "delay") return <AriaTooltipTrigger delay={delay} {...props} />;
  const { children, trigger, ...rest } = props;
  return (
    <AriaTooltipTrigger delay={delay} {...rest} trigger="focus">
      <Landing disabled={rest.isDisabled || trigger === "focus"} closeOnPress={rest.shouldCloseOnPress !== false} />
      {children}
    </AriaTooltipTrigger>
  );
}

function Landing({ disabled = false, closeOnPress }: { disabled?: boolean; closeOnPress: boolean }) {
  const state = useContext(TooltipTriggerStateContext);
  const context = useContext(TooltipContext) as { triggerRef?: RefObject<Element | null> } | null;
  const spare = useRef<Element | null>(null);
  const ref = context?.triggerRef ?? spare;
  const over = useRef(false);
  const known = useRef(true);
  const dismissed = useRef(false);
  const isOpen = state?.isOpen ?? false;
  const off = disabled || !state;

  const close = () => state?.close(true);

  const edge = useForgivingEdge({
    active: isOpen && !off,
    forgiveness: FORGIVENESS,
    bodies: () => {
      const el = ref.current;
      return el ? [el.getBoundingClientRect()] : [];
    },
    onLeave: close,
    onMove(m, inside) {
      if (inside || over.current) known.current = true;
      if (known.current) return;
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const dx = clamp(m.x, r.left, r.right) - m.x;
      const dy = clamp(m.y, r.top, r.bottom) - m.y;
      if (dx * m.vx + dy * m.vy <= 0) close();
    },
    onRest() {
      if (!known.current && !over.current) close();
    },
  });
  const { arm } = edge;

  useEffect(() => {
    const el = ref.current;
    if (off || !el) return;
    const enter = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType === "touch") return;
      over.current = true;
      known.current = true;
      arm(true);
    };
    const leave = () => {
      over.current = false;
      dismissed.current = false;
    };
    const press = () => {
      if (closeOnPress && over.current) dismissed.current = true;
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", press);
    el.addEventListener("keydown", press);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("keydown", press);
      over.current = false;
      dismissed.current = false;
    };
  }, [ref, off, arm, closeOnPress]);

  useEffect(() => {
    if (!isOpen) {
      known.current = true;
      return;
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && over.current) dismissed.current = true;
    };
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [isOpen]);

  usePointerLanding(ref, {
    group: "tooltip",
    open: isOpen,
    disabled: off,
    onLand() {
      if (!state || dismissed.current) return;
      if (state.isOpen) {
        if (!over.current) return;
        known.current = true;
        arm(true);
        return;
      }
      known.current = over.current;
      arm(over.current);
      state.open(true);
    },
  });

  return null;
}

export interface TooltipProps extends Omit<AriaTooltipProps, "children"> {
  children?: ReactNode;
  shortcut?: ReactNode;
  arrow?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export function Tooltip({
  children,
  shortcut,
  arrow = false,
  placement = "top",
  offset,
  className,
  ...props
}: TooltipProps) {
  return (
    <>
      <style href="miyuki-tooltip" precedence="miyuki">
        {keyframes}
      </style>
      <AriaTooltip
        {...props}
        placement={placement}
        offset={offset ?? (arrow ? 9 : 6)}
        className={composeRenderProps(className, (cls) =>
          cn(
            "max-w-60 rounded-md bg-primary px-2 py-1 text-xs leading-4 text-primary-foreground shadow-md select-none",
            "origin-(--trigger-anchor-point)",
            "data-[placement=top]:[--miyuki-tooltip-y:4px] data-[placement=bottom]:[--miyuki-tooltip-y:-4px]",
            "data-[placement=left]:[--miyuki-tooltip-x:4px] data-[placement=right]:[--miyuki-tooltip-x:-4px]",
            "data-[entering]:animate-[miyuki-tooltip-in_160ms_cubic-bezier(0.22,1,0.36,1)]",
            "data-[exiting]:animate-[miyuki-tooltip-out_100ms_ease-in_forwards]",
            "motion-reduce:data-[entering]:animate-[miyuki-tooltip-fade-in_100ms_ease-out]",
            "motion-reduce:data-[exiting]:animate-[miyuki-tooltip-fade-out_100ms_ease-in_forwards]",
            cls,
          ),
        )}
      >
        {arrow && (
          <OverlayArrow className="group/arrow data-[placement=top]:-mt-px data-[placement=bottom]:-mb-px data-[placement=left]:-ml-px data-[placement=right]:-mr-px">
            <svg
              width={12}
              height={12}
              viewBox="0 0 12 12"
              aria-hidden="true"
              className={cn(
                "block fill-primary",
                "group-data-[placement=bottom]/arrow:rotate-180",
                "group-data-[placement=left]/arrow:-rotate-90",
                "group-data-[placement=right]/arrow:rotate-90",
              )}
            >
              <path d="M0 0 4.8 4.8Q6 6 7.2 4.8L12 0Z" />
            </svg>
          </OverlayArrow>
        )}
        {shortcut != null ? (
          <span className="flex items-center gap-2">
            <span className="min-w-0">{children}</span>
            <kbd className="-me-1 inline-flex h-4 shrink-0 items-center rounded-[4px] bg-primary-foreground/15 px-1 font-mono text-[11px] leading-none text-primary-foreground/85">
              {shortcut}
            </kbd>
          </span>
        ) : (
          children
        )}
      </AriaTooltip>
    </>
  );
}

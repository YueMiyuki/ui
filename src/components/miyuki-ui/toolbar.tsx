"use client";

import { motion, type Transition, useReducedMotion } from "motion/react";
import { type ComponentProps, createContext, type ReactNode, type Ref, useContext } from "react";
import {
  Toolbar as AriaToolbar,
  type ToolbarProps as AriaToolbarProps,
  composeRenderProps,
  Separator,
  type SeparatorProps,
  ToggleButton,
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "react-aria-components";
import { cn } from "@/lib/utils";

export type ToolbarOrientation = "horizontal" | "vertical";
export type ToggleSize = "sm" | "md" | "lg";

const LayoutContext = createContext<{ orientation: ToolbarOrientation; size: ToggleSize | null }>({
  orientation: "horizontal",
  size: null,
});

const FILL: Transition = { type: "spring", stiffness: 500, damping: 30 };
const DRAIN: Transition = { duration: 0.12, ease: "easeOut" };
const FADE: Transition = { duration: 0.12, ease: "easeOut" };

const sizes: Record<ToggleSize, { text: string; square: string; start: string }> = {
  sm: { text: "h-8 px-2.5", square: "size-8", start: "ps-2" },
  md: { text: "h-9 px-3", square: "size-9", start: "ps-2.5" },
  lg: { text: "h-11 px-4", square: "size-11", start: "ps-3.5" },
};

export interface ToolbarProps extends Omit<AriaToolbarProps, "children" | "className"> {
  children?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export function Toolbar({ orientation = "horizontal", className, children, ...props }: ToolbarProps) {
  return (
    <AriaToolbar
      {...props}
      orientation={orientation}
      className={cn(
        "flex w-fit max-w-full gap-0.5 rounded-xl border border-border bg-card p-1 text-foreground shadow-xs",
        orientation === "vertical" ? "flex-col items-center" : "items-center",
        className,
      )}
    >
      <LayoutContext value={{ orientation, size: "sm" }}>{children}</LayoutContext>
    </AriaToolbar>
  );
}

export interface ToolbarGroupProps extends ComponentProps<"div"> {}

export function ToolbarGroup({ className, ...props }: ToolbarGroupProps) {
  const { orientation } = useContext(LayoutContext);
  return (
    <div
      role="group"
      {...props}
      className={cn("flex gap-0.5", orientation === "vertical" ? "flex-col items-center" : "items-center", className)}
    />
  );
}

export interface ToolbarSeparatorProps extends Omit<SeparatorProps, "orientation"> {}

export function ToolbarSeparator({ className, ...props }: ToolbarSeparatorProps) {
  const { orientation } = useContext(LayoutContext);
  const across = orientation === "horizontal";
  return (
    <Separator
      {...props}
      elementType="div"
      orientation={across ? "vertical" : "horizontal"}
      className={cn("shrink-0 self-center bg-border", across ? "mx-0.5 h-5 w-px" : "my-0.5 h-px w-5", className)}
    />
  );
}

export interface ToggleGroupProps extends Omit<ToggleButtonGroupProps, "children" | "className" | "orientation"> {
  children?: ReactNode;
  className?: string;
  orientation?: ToolbarOrientation;
  size?: ToggleSize;
  ref?: Ref<HTMLDivElement>;
}

export function ToggleGroup({ orientation: own, size, className, children, ...props }: ToggleGroupProps) {
  const layout = useContext(LayoutContext);
  const orientation = own ?? layout.orientation;
  return (
    <ToggleButtonGroup
      {...props}
      orientation={orientation}
      className={cn("flex gap-0.5", orientation === "vertical" ? "flex-col items-center" : "items-center", className)}
    >
      <LayoutContext value={{ orientation, size: size ?? layout.size }}>{children}</LayoutContext>
    </ToggleButtonGroup>
  );
}

export interface ToggleProps extends Omit<ToggleButtonProps, "children"> {
  icon?: ReactNode;
  children?: ReactNode;
  size?: ToggleSize;
  ref?: Ref<HTMLButtonElement>;
}

export function Toggle({ icon, size: own, className, children, ...props }: ToggleProps) {
  const layout = useContext(LayoutContext);
  const reduce = useReducedMotion();
  const size = own ?? layout.size ?? "md";
  const iconOnly = children == null;

  return (
    <ToggleButton
      {...props}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/toggle relative isolate inline-flex shrink-0 cursor-default items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap text-foreground outline-none select-none",
          "transition-[transform,background-color,color,box-shadow] duration-150 ease-settle",
          "data-[hovered]:bg-accent data-[selected]:text-brand-strong data-[pressed]:scale-[0.97]",
          "data-[focus-visible]:z-10 data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
          size === "lg" && "[&_svg]:size-[18px]",
          iconOnly ? sizes[size].square : [sizes[size].text, icon != null && sizes[size].start],
          cls,
        ),
      )}
    >
      {({ isSelected }) => (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
          >
            <motion.span
              className="absolute inset-0 origin-bottom bg-brand-soft transition-colors duration-150 group-data-[hovered]/toggle:bg-[color-mix(in_oklab,var(--brand-soft)_86%,var(--brand))]"
              initial={false}
              animate={
                isSelected
                  ? {
                      scaleY: 1,
                      opacity: 1,
                      transition: reduce
                        ? { scaleY: { duration: 0 }, opacity: FADE }
                        : { scaleY: FILL, opacity: { duration: 0 } },
                    }
                  : {
                      scaleY: reduce ? 1 : 0,
                      opacity: 0,
                      transition: { opacity: DRAIN, scaleY: { duration: 0, delay: DRAIN.duration } },
                    }
              }
            />
          </span>
          {icon}
          {children != null && <span>{children}</span>}
        </>
      )}
    </ToggleButton>
  );
}

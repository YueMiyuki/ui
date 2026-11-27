"use client";

import { X } from "lucide-react";
import { motion, useReducedMotion, useSpring } from "motion/react";
import { type Ref, useRef, useState } from "react";
import { Button as AriaButton, type ButtonProps as AriaButtonProps, composeRenderProps } from "react-aria-components";
import { type PointerMotion, useForgivingTarget, usePointerMotion } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type CloseButtonSize = "sm" | "md" | "lg";
export type CloseButtonVariant = "ghost" | "filled";

export interface CloseButtonProps extends Omit<AriaButtonProps, "children"> {
  size?: CloseButtonSize;
  variant?: CloseButtonVariant;
  forgiving?: boolean;
  directional?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const sizes: Record<CloseButtonSize, { box: string; icon: string }> = {
  sm: { box: "size-5", icon: "size-3" },
  md: { box: "size-6", icon: "size-3.5" },
  lg: { box: "size-8", icon: "size-4" },
};

const variants: Record<CloseButtonVariant, string> = {
  ghost: "data-[hovered]:bg-accent data-[near]:bg-accent",
  filled: "bg-secondary data-[hovered]:bg-accent data-[near]:bg-accent",
};

const TURN = { stiffness: 240, damping: 15 } as const;
const PUSH = { stiffness: 520, damping: 20 } as const;

export function CloseButton({
  size = "md",
  variant = "ghost",
  forgiving = true,
  directional = true,
  className,
  "aria-label": ariaLabel = "Close",
  onHoverStart,
  onHoverEnd,
  ref,
  ...props
}: CloseButtonProps) {
  const reduce = useReducedMotion() ?? false;
  const own = useRef<HTMLButtonElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const live = directional && !reduce;
  const turn = useSpring(0, TURN);
  const dx = useSpring(0, PUSH);
  const dy = useSpring(0, PUSH);
  const brush = useRef({ angle: 0, way: 1, met: false, x: 0, y: 0, vx: 0, vy: 0, speed: 0 });

  useForgivingTarget(own, { disabled: !forgiving || props.isDisabled });

  const kick = () => {
    const el = own.current;
    const b = brush.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const torque = (b.x - r.left - r.width / 2) * b.vy - (b.y - r.top - r.height / 2) * b.vx;
    if (Math.abs(torque) > r.width * 12) b.way = Math.sign(torque);
    b.angle += b.way * (b.speed > 900 ? 180 : 90);
    turn.set(b.angle);
    if (b.speed < 60) return;
    const push = Math.min(1, b.speed / 800) * 2.5;
    dx.jump((b.vx / b.speed) * push);
    dy.jump((b.vy / b.speed) * push);
    dx.set(0);
    dy.set(0);
  };

  const note = (m: PointerMotion) => {
    const b = brush.current;
    b.x = m.x;
    b.y = m.y;
    b.vx = m.vx;
    b.vy = m.vy;
    b.speed = m.speed;
    if (b.met) return;
    b.met = true;
    kick();
  };

  usePointerMotion({ disabled: !live || !hovered, onMove: note, onRest: note });

  return (
    <AriaButton
      {...props}
      ref={(node) => {
        own.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      aria-label={ariaLabel}
      onHoverStart={(event) => {
        onHoverStart?.(event);
        brush.current.met = false;
        setHovered(true);
      }}
      onHoverEnd={(event) => {
        onHoverEnd?.(event);
        setHovered(false);
        if (live && brush.current.met) kick();
      }}
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/close inline-flex shrink-0 cursor-default items-center justify-center rounded-full text-muted-foreground select-none outline-none",
          "transition-[transform,background-color,color] duration-150 ease-settle",
          "data-[hovered]:text-foreground data-[near]:text-foreground data-[pressed]:scale-[0.94]",
          "focus-visible:ring-[3px] focus-visible:ring-ring data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          "disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          sizes[size].box,
          variants[variant],
          cls,
        ),
      )}
    >
      <motion.span aria-hidden="true" className="pointer-events-none flex" style={{ rotate: turn, x: dx, y: dy }}>
        <X
          strokeWidth={2}
          className={cn(
            "shrink-0",
            !directional &&
              "transition-transform duration-200 ease-settle group-data-[hovered]/close:rotate-90 group-data-[near]/close:rotate-90 motion-reduce:transition-none motion-reduce:group-data-[hovered]/close:rotate-0 motion-reduce:group-data-[near]/close:rotate-0",
            sizes[size].icon,
          )}
        />
      </motion.span>
    </AriaButton>
  );
}

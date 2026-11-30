"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { createContext, type ReactNode, type Ref, useContext, useLayoutEffect, useRef, useState } from "react";
import {
  composeRenderProps,
  RadioButton,
  RadioField,
  type RadioFieldProps,
  RadioGroup,
  type RadioGroupProps,
  Text,
} from "react-aria-components";
import { cn } from "@/lib/utils";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const RADIUS = 13;
const BEAD = 40;

const radius = (w: number, h: number) => Math.max(0, Math.min(RADIUS, w / 2 - 1, h / 2 - 1));

function outline({ x, y, w, h }: Box) {
  const r = radius(w, h);
  const l = x + 1;
  const t = y + 1;
  const rt = x + w - 1;
  const b = y + h - 1;
  const n = (v: number) => Math.round(v * 100) / 100;
  return `M${n(l + r)} ${n(t)}H${n(rt - r)}A${n(r)} ${n(r)} 0 0 1 ${n(rt)} ${n(t + r)}V${n(b - r)}A${n(r)} ${n(r)} 0 0 1 ${n(rt - r)} ${n(b)}H${n(l + r)}A${n(r)} ${n(r)} 0 0 1 ${n(l)} ${n(b - r)}V${n(t + r)}A${n(r)} ${n(r)} 0 0 1 ${n(l + r)} ${n(t)}Z`;
}

function lap({ w, h }: Box) {
  const r = radius(w, h);
  const top = w - 2 - 2 * r;
  const side = h - 2 - 2 * r;
  const q = (Math.PI * r) / 2;
  return {
    length: 2 * top + 2 * side + 4 * q,
    corners: [
      { at: 2 * top + 2 * side + 3 * q + q / 2, cx: 0, cy: 0 },
      { at: top + q / 2, cx: 1, cy: 0 },
      { at: top + side + q + q / 2, cx: 1, cy: 1 },
      { at: 2 * top + side + 2 * q + q / 2, cx: 0, cy: 1 },
    ],
  };
}

const Context = createContext<{
  register: (value: string, el: HTMLElement) => () => void;
  orientation: "horizontal" | "vertical";
} | null>(null);

export interface PlanPickerProps
  extends Omit<RadioGroupProps, "children" | "value" | "defaultValue" | "onChange" | "orientation"> {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function PlanPicker({
  value,
  defaultValue = null,
  onChange,
  orientation = "horizontal",
  className,
  children,
  ...props
}: PlanPickerProps) {
  const reduce = useReducedMotion() === true;
  const [inner, setInner] = useState<string | null>(defaultValue);
  const selected = value !== undefined ? value : inner;
  const grid = useRef<HTMLDivElement>(null);
  const layer = useRef<SVGGElement>(null);
  const canvas = useRef<SVGSVGElement>(null);
  const outlineRef = useRef<SVGPathElement>(null);
  const [cards] = useState(() => new Map<string, HTMLElement>());
  const [observer, setObserver] = useState<ResizeObserver | null>(null);
  const on = useRef<string | null>(null);
  const bx = useMotionValue(0);
  const by = useMotionValue(0);
  const bw = useMotionValue(0);
  const bh = useMotionValue(0);
  const shown = useMotionValue(0);
  const beadOffset = useMotionValue(0);
  const beadOpacity = useMotionValue(0);
  const beadDash = useMotionValue("0 1");
  const d = useTransform([bx, by, bw, bh], ([x, y, w, h]: number[]) => (w > 0 ? outline({ x, y, w, h }) : ""));
  const latest = useRef({ selected, reduce });

  const boxOf = (v: string | null): Box | null => {
    const el = v === null ? undefined : cards.get(v);
    const g = grid.current;
    const s = canvas.current;
    if (!el || !g || !s || el.offsetWidth === 0) return null;
    const gr = s.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const k = Math.abs(gr.width - g.offsetWidth) < 1 || g.offsetWidth === 0 ? 1 : gr.width / g.offsetWidth;
    const dpr = window.devicePixelRatio || 1;
    const left = Math.floor(er.left * dpr + 0.01) / dpr;
    const top = Math.floor(er.top * dpr + 0.01) / dpr;
    const right = Math.ceil(er.right * dpr - 0.01) / dpr;
    const bottom = Math.ceil(er.bottom * dpr - 0.01) / dpr;
    return { x: (left - gr.left) / k, y: (top - gr.top) / k, w: (right - left) / k, h: (bottom - top) / k };
  };

  const jump = (box: Box) => {
    bx.jump(box.x);
    by.jump(box.y);
    bw.jump(box.w);
    bh.jump(box.h);
  };

  const place = useRef(() => {});
  const reposition = () => {
    const box = boxOf(latest.current.selected);
    if (!box) return;
    if (bx.isAnimating() || bw.isAnimating()) {
      animate(bx, box.x, SETTLE);
      animate(by, box.y, SETTLE);
      animate(bw, box.w, SETTLE);
      animate(bh, box.h, SETTLE);
    } else jump(box);
  };

  useLayoutEffect(() => {
    latest.current = { selected, reduce };
    place.current = reposition;
  });

  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => place.current());
    setObserver(ro);
    if (grid.current) ro.observe(grid.current);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const box = boxOf(selected);
    const prev = on.current;
    on.current = selected;
    if (!box) {
      animate(shown, 0, { duration: 0.12 });
      return;
    }
    const from = boxOf(prev);
    if (!from || prev === selected || bw.get() === 0) {
      jump(box);
      shown.jump(1);
      outlineRef.current?.setAttribute("d", outline(box));
      if (layer.current) layer.current.style.opacity = "1";
      grid.current?.setAttribute("data-ready", "");
      return;
    }
    if (reduce) {
      jump(box);
      shown.jump(0);
      animate(shown, 1, { duration: 0.16, ease: "easeOut" });
      return;
    }
    shown.jump(1);
    const start = { x: bx.get(), y: by.get(), w: bw.get(), h: bh.get() };
    animate(bx, box.x, SETTLE);
    animate(by, box.y, SETTLE);
    animate(bw, box.w, SETTLE);
    animate(bh, box.h, SETTLE);
    const ox = start.x + start.w / 2;
    const oy = start.y + start.h / 2;
    const { length, corners } = lap(box);
    let corner = corners[0];
    let best = Number.POSITIVE_INFINITY;
    for (const c of corners) {
      const dist = (box.x + c.cx * box.w - ox) ** 2 + (box.y + c.cy * box.h - oy) ** 2;
      if (dist < best - 0.5) {
        best = dist;
        corner = c;
      }
    }
    const s = corner.at - BEAD / 2;
    beadDash.set(`${BEAD} ${Math.max(0, length - BEAD)}`);
    beadOffset.jump(-s);
    beadOpacity.jump(0);
    animate(beadOffset, -(s + length), { duration: 0.5, delay: 0.18, ease: [0.45, 0, 0.3, 1] });
    animate(beadOpacity, [0, 1, 1, 0], { duration: 0.5, delay: 0.18, times: [0, 0.12, 0.72, 1], ease: "linear" });
  }, [selected, reduce, bx, by, bw, bh, shown, beadDash, beadOffset, beadOpacity]);

  const register = (v: string, el: HTMLElement) => {
    cards.set(v, el);
    observer?.observe(el);
    return () => {
      if (cards.get(v) === el) cards.delete(v);
      observer?.unobserve(el);
    };
  };

  return (
    <RadioGroup
      {...props}
      value={selected}
      onChange={(next) => {
        if (value === undefined) setInner(next);
        onChange?.(next);
      }}
      orientation={orientation}
      className={composeRenderProps(className, (cls) => cn("@container w-full data-[disabled]:opacity-50", cls))}
    >
      <div
        ref={grid}
        className={cn(
          "group/plans relative grid grid-cols-1 gap-3",
          orientation === "horizontal" && "@[480px]:auto-cols-fr @[480px]:grid-flow-col @[480px]:grid-cols-none",
        )}
      >
        <Context value={{ register, orientation }}>{children}</Context>
        <svg
          ref={canvas}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
        >
          <motion.g ref={layer} style={{ opacity: shown }}>
            <motion.path ref={outlineRef} d={d} fill="none" strokeWidth={2} className="stroke-brand" />
            <motion.path
              d={d}
              fill="none"
              strokeWidth={9}
              strokeLinecap="round"
              className="stroke-brand/20 dark:stroke-brand/30"
              style={{ strokeDasharray: beadDash, strokeDashoffset: beadOffset, opacity: beadOpacity }}
            />
            <motion.path
              d={d}
              fill="none"
              strokeWidth={3.5}
              strokeLinecap="round"
              className="stroke-brand dark:stroke-[color-mix(in_oklab,var(--brand)_55%,white)]"
              style={{ strokeDasharray: beadDash, strokeDashoffset: beadOffset, opacity: beadOpacity }}
            />
          </motion.g>
        </svg>
      </div>
    </RadioGroup>
  );
}

export interface PlanOptionProps extends Omit<RadioFieldProps, "children" | "value"> {
  value: string;
  name: ReactNode;
  price: ReactNode;
  period?: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function PlanOption({ value, name, price, period, description, badge, className, ...props }: PlanOptionProps) {
  const picker = useContext(Context);
  const el = useRef<HTMLDivElement | null>(null);
  const register = picker?.register;

  useLayoutEffect(() => {
    if (!register || !el.current) return;
    return register(value, el.current);
  }, [register, value]);

  return (
    <RadioField
      {...props}
      ref={el}
      value={value}
      className={composeRenderProps(className, (cls, { isSelected }) =>
        cn(
          "relative flex min-w-0 flex-col rounded-xl border border-border p-5 shadow-xs",
          "transition-[background-color,border-color,box-shadow] duration-300 ease-settle",
          isSelected
            ? "bg-brand-soft outline-2 outline-offset-[-2px] outline-brand group-data-[ready]/plans:outline-none"
            : "bg-card has-[[data-hovered]]:border-border-strong",
          "has-[[data-focus-visible]]:ring-[3px] has-[[data-focus-visible]]:ring-ring",
          "data-[disabled]:opacity-50",
          cls,
        ),
      )}
    >
      {({ isSelected }) => (
        <>
          <RadioButton
            className={cn(
              "w-fit pr-20 text-sm leading-5 font-medium text-foreground outline-none select-none [text-box:trim-start_cap_alphabetic]",
              "before:absolute before:inset-0 before:rounded-xl before:content-['']",
              "data-[disabled]:cursor-not-allowed",
            )}
          >
            {name}
          </RadioButton>
          <Text slot="description" elementType="div" className="flex flex-1 flex-col">
            {badge != null && (
              <span
                className={cn(
                  "absolute top-4 right-4 rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium transition-colors duration-300 ease-settle",
                  isSelected ? "bg-card text-brand-strong dark:bg-background/60" : "bg-brand-soft text-brand-strong",
                )}
              >
                {badge}
              </span>
            )}
            <span className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
              <span
                className={cn(
                  "text-3xl leading-none font-semibold tracking-[-0.03em] tabular-nums transition-colors duration-300 ease-settle",
                  isSelected ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {price}
              </span>
              {period != null && <span className="text-[13px] whitespace-nowrap text-muted-foreground">{period}</span>}
            </span>
            {description != null && (
              <span className="mt-3 text-[13px] leading-5 text-muted-foreground [text-box:trim-end_cap_alphabetic]">
                {description}
              </span>
            )}
          </Text>
        </>
      )}
    </RadioField>
  );
}

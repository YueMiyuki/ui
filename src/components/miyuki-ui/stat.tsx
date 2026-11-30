"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  Children,
  createContext,
  type HTMLAttributes,
  isValidElement,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { MorphIcon, MorphPath, type MorphShapes } from "@/components/miyuki-ui/path-morph";
import { Skeleton } from "@/components/miyuki-ui/skeleton";
import { cn } from "@/lib/utils";

const ARROW = "M5.5 12L18.5 12M12.5 6L18.5 12L12.5 18";

const arrows = {
  up: { paths: [ARROW], rotate: -90 },
  down: { paths: [ARROW], rotate: 90 },
  flat: { paths: ["M6.5 12L17.5 12M17.5 12L17.5 12L17.5 12"], rotate: 0 },
} satisfies MorphShapes;

const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

const InGroup = createContext(false);

const round = (n: number) => Math.round(n * 100) / 100;

function monotone(points: [number, number][]) {
  const n = points.length;
  if (n === 0) return "";
  const [x0, y0] = points[0];
  if (n === 1) return `M${round(x0)} ${round(y0)}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1][0] - points[i][0]);
    m.push((points[i + 1][1] - points[i][1]) / dx[i]);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t.push(0);
    else {
      const a = 2 * dx[i] + dx[i - 1];
      const b = dx[i] + 2 * dx[i - 1];
      t.push((a + b) / (a / m[i - 1] + b / m[i]));
    }
  }
  t.push(m[n - 2]);
  let d = `M${round(x0)} ${round(y0)}`;
  for (let i = 0; i < n - 1; i++) {
    const [xa, ya] = points[i];
    const [xb, yb] = points[i + 1];
    const h = dx[i] / 3;
    d += `C${round(xa + h)} ${round(ya + t[i] * h)} ${round(xb - h)} ${round(yb - t[i + 1] * h)} ${round(xb)} ${round(yb)}`;
  }
  return d;
}

const DRAW_MS = 900;

function Trend({ values, height = 44 }: { values: number[]; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [seen, setSeen] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen]);

  const pad = 4;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const points: [number, number][] = values.map((v, i) => [
    pad + (values.length > 1 ? (i / (values.length - 1)) * (width - pad * 2) : (width - pad * 2) / 2),
    hi === lo ? height / 2 : pad + (1 - (v - lo) / span) * (height - pad * 2),
  ]);
  const line = monotone(points);
  const last = points[points.length - 1];
  const wash = points.length > 1 ? `${line}L${round(last[0])} ${height}L${round(points[0][0])} ${height}Z` : "";
  const shown = seen || reduce === true;
  const draw = reduce ? "opacity 200ms ease-out" : `stroke-dashoffset ${DRAW_MS}ms cubic-bezier(0.45,0.05,0.25,1)`;

  return (
    <div ref={box} className="w-full" style={{ height }}>
      {width > 0 && values.length > 0 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block overflow-visible text-brand"
        >
          <defs>
            <linearGradient id={`${id}-wash`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity={0.2} />
              <stop offset="0.6" stopColor="currentColor" stopOpacity={0.07} />
              <stop offset="1" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
            <clipPath id={`${id}-reveal`}>
              <rect
                x={0}
                y={-pad}
                width={width}
                height={height + pad * 2}
                className="origin-left [transform-box:fill-box]"
                style={{
                  transform: shown ? "scaleX(1)" : "scaleX(0)",
                  transition: reduce ? "none" : `transform ${DRAW_MS}ms cubic-bezier(0.45,0.05,0.25,1) 60ms`,
                }}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${id}-reveal)`}>
            <MorphPath d={wash} fill={`url(#${id}-wash)`} />
          </g>
          <MorphPath
            d={line}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: reduce ? undefined : 1,
              strokeDashoffset: reduce ? undefined : shown ? 0 : 1,
              opacity: reduce && !shown ? 0 : 1,
              transition: draw,
            }}
          />
          <motion.circle
            r={3}
            className="fill-current stroke-card"
            strokeWidth={1.5}
            initial={false}
            animate={{ cx: last[0], cy: last[1], opacity: shown ? 1 : 0, scale: shown ? 1 : 0.4 }}
            transition={{
              cx: { type: "spring", stiffness: 420, damping: 34 },
              cy: { type: "spring", stiffness: 420, damping: 34 },
              opacity: { duration: 0.2, delay: shown && !reduce ? DRAW_MS / 1000 - 0.15 : 0 },
              scale: reduce
                ? { duration: 0 }
                : { type: "spring", stiffness: 500, damping: 30, delay: shown ? DRAW_MS / 1000 - 0.15 : 0 },
            }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
        </svg>
      )}
    </div>
  );
}

export interface StatProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  delta?: number;
  deltaLabel?: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  trend?: number[];
  invert?: boolean;
  loading?: boolean;
  ref?: Ref<HTMLElement>;
}

export function Stat({
  label,
  value,
  unit,
  delta,
  deltaLabel,
  hint,
  icon,
  trend,
  invert = false,
  loading = false,
  className,
  ref,
  ...props
}: StatProps) {
  const inGroup = useContext(InGroup);
  const Root = (inGroup ? "div" : "dl") as "div";
  const direction = delta == null ? null : delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  const good = direction == null || direction === "flat" ? null : (direction === "up") !== invert;
  const trimmed = "[text-box:trim-both_cap_alphabetic]";

  return (
    <Root
      {...props}
      ref={ref as Ref<HTMLDivElement>}
      aria-busy={loading || undefined}
      className={cn(
        "flex min-w-0 flex-col text-foreground",
        inGroup ? "p-4 @min-[36rem]/stats:p-5" : "rounded-xl border border-border bg-card p-5 shadow-sm",
        className,
      )}
    >
      <dt className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span className={cn("min-w-0", trimmed)}>{label}</span>
        {icon != null && (
          <span aria-hidden="true" className="-my-1 flex shrink-0 [&_svg]:size-4 [&_svg]:shrink-0">
            {icon}
          </span>
        )}
      </dt>
      <dd className="mt-3.5">
        {loading ? (
          <Skeleton className="h-[21px] w-28 rounded-md" />
        ) : (
          <span
            className={cn(
              "block font-display text-[30px] leading-none font-semibold tracking-[-0.025em] tabular-nums",
              trimmed,
            )}
          >
            {value}
            {unit != null && (
              <>
                {" "}
                <span className="font-sans text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>
              </>
            )}
          </span>
        )}
      </dd>
      {(direction != null || deltaLabel != null) && (
        <dd className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {loading ? (
            <Skeleton className="h-5 w-32 rounded-full" />
          ) : (
            <>
              {direction != null && (
                <span
                  className={cn(
                    "inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full ps-1 pe-1.5 text-xs font-medium tabular-nums",
                    "transition-[background-color,color] duration-200 ease-settle",
                    good == null
                      ? "bg-muted text-muted-foreground"
                      : good
                        ? "bg-success-soft text-success-strong"
                        : "bg-destructive-soft text-destructive-strong",
                  )}
                >
                  <MorphIcon shapes={arrows} shape={direction} size={12} strokeWidth={2.6} />
                  <span className="sr-only">
                    {direction === "up" ? "Up " : direction === "down" ? "Down " : "Unchanged "}
                  </span>
                  {percent.format(Math.abs(delta ?? 0))}%
                </span>
              )}
              {deltaLabel != null && (
                <span className={cn("min-w-0 text-[13px] text-muted-foreground", trimmed)}>{deltaLabel}</span>
              )}
            </>
          )}
        </dd>
      )}
      {hint != null && <dd className={cn("mt-3 text-[13px] leading-5 text-muted-foreground", trimmed)}>{hint}</dd>}
      {trend != null && trend.length > 0 && (
        <dd aria-hidden="true" className="mt-4 -mx-1">
          {loading ? <Skeleton className="h-11 w-full rounded-md" /> : <Trend values={trend} />}
        </dd>
      )}
    </Root>
  );
}

const midColumns = "@min-[18rem]/stats:grid-cols-2";

const wideColumns: Record<number, string> = {
  1: "",
  2: "",
  3: "@min-[33rem]/stats:grid-cols-3",
  4: "@min-[44rem]/stats:grid-cols-4",
  5: "@min-[55rem]/stats:grid-cols-5",
  6: "@min-[66rem]/stats:grid-cols-6",
};

export interface StatGroupProps extends HTMLAttributes<HTMLDivElement> {
  columns?: number;
  ref?: Ref<HTMLDivElement>;
}

export function StatGroup({ columns, className, children, ...props }: StatGroupProps) {
  const count = Children.toArray(children).filter(isValidElement).length;
  const cols = Math.min(6, Math.max(1, Math.round(columns ?? Math.min(4, Math.max(1, count)))));

  return (
    <InGroup value={true}>
      <div
        {...props}
        className={cn(
          "@container/stats overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-sm",
          className,
        )}
      >
        <dl
          className={cn(
            "-ms-px -mt-px grid grid-cols-1",
            cols > 1 && midColumns,
            wideColumns[cols],
            "[&>*]:border-s [&>*]:border-t [&>*]:border-border",
          )}
        >
          {children}
        </dl>
      </div>
    </InGroup>
  );
}

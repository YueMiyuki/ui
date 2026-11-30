"use client";

import { useReducedMotion } from "motion/react";
import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export interface TabBarProps extends Omit<ComponentProps<"nav">, "onChange" | "defaultValue"> {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export interface TabBarItemProps {
  value: string;
  icon: ReactNode;
  label: string;
  badge?: number | string;
  href?: string;
  className?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  ref?: Ref<HTMLElement>;
}

interface TabBarContextValue {
  selected: string | undefined;
  stop: string | undefined;
  ready: boolean;
  select: (value: string) => void;
}

const TabBarContext = createContext<TabBarContextValue | null>(null);

const REST = 56;
const PAD = 18;
const END = 20;
const ICON = 20;
const GAP = 8;
const HEIGHT = 44;
const STEP = 1 / 240;
const LEAD = { k: 640, c: 44 };
const TRAIL = { k: 230, c: 29 };
const GROW = { k: 420, c: 34 };

interface Spring {
  k: number;
  c: number;
}

interface Engine {
  els: HTMLElement[];
  labels: HTMLElement[];
  labelW: number[];
  gap: number[];
  w: number[];
  wv: number[];
  tw: number[];
  alpha: number[];
  left: number;
  leftV: number;
  right: number;
  rightV: number;
  tLeft: number;
  tRight: number;
  leftSpring: Spring;
  rightSpring: Spring;
  index: number;
  rtl: boolean;
  started: boolean;
  raf: number;
  last: number;
  acc: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const overlap = (a0: number, a1: number, b0: number, b1: number) =>
  a1 > a0 ? clamp((Math.min(a1, b1) - Math.max(a0, b0)) / (a1 - a0), 0, 1) : 0;

function createEngine(): Engine {
  return {
    els: [],
    labels: [],
    labelW: [],
    gap: [],
    w: [],
    wv: [],
    tw: [],
    alpha: [],
    left: 0,
    leftV: 0,
    right: 0,
    rightV: 0,
    tLeft: 0,
    tRight: 0,
    leftSpring: GROW,
    rightSpring: GROW,
    index: -1,
    rtl: false,
    started: false,
    raf: 0,
    last: 0,
    acc: 0,
  };
}

export function TabBar({
  value,
  defaultValue,
  onChange,
  className,
  children,
  "aria-label": ariaLabel = "Main",
  ...props
}: TabBarProps) {
  const [own, setOwn] = useState(defaultValue);
  const selected = value ?? own;
  const reduce = useReducedMotion() === true;
  const [ready, setReady] = useState(false);
  const [engine] = useState(createEngine);
  const listRef = useRef<HTMLUListElement>(null);
  const poolRef = useRef<HTMLSpanElement>(null);
  const reduceRef = useRef(reduce);

  const values = Children.toArray(children).flatMap((child) =>
    isValidElement<TabBarItemProps>(child) && typeof child.props.value === "string" ? [child.props.value] : [],
  );
  const stop = selected !== undefined && values.includes(selected) ? selected : values[0];
  const count = values.length;
  const order = values.join("\u0000");

  const select = (next: string) => {
    if (value === undefined) setOwn(next);
    if (next !== selected) onChange?.(next);
  };

  useLayoutEffect(() => {
    reduceRef.current = reduce;
  });

  useLayoutEffect(() => {
    const list = listRef.current;
    const pool = poolRef.current;
    if (!list || !pool) return;
    const e = engine;

    const collect = () => {
      e.els = Array.from(list.querySelectorAll<HTMLElement>("[data-miyuki-tab-bar-item]"));
      e.labels = e.els.map((el) => el.querySelector<HTMLElement>("[data-miyuki-tab-bar-label]") ?? el);
      const n = e.els.length;
      if (e.w.length !== n) {
        e.w = e.els.map((el) => el.offsetWidth);
        e.wv = new Array(n).fill(0);
        e.alpha = e.labels.map((label) => Number(label.style.opacity || 0));
      }
    };

    const measure = () => {
      e.labelW = e.labels.map((label) => label.offsetWidth);
      e.gap = e.labels.map((label) => parseFloat(getComputedStyle(label).marginInlineStart) || GAP);
      e.tw = e.els.map((_, i) => (i === e.index ? PAD + ICON + e.gap[i] + e.labelW[i] + END : REST));
    };

    const starts = (widths: number[]) => {
      const rtl = e.rtl;
      const total = widths.reduce((a, b) => a + b, 0);
      const out: number[] = [];
      let x = 0;
      for (const w of widths) {
        out.push(list.offsetLeft + (rtl ? total - x - w : x));
        x += w;
      }
      return { out, rtl };
    };

    const aim = () => {
      if (e.index < 0) return;
      const { out } = starts(e.tw);
      e.tLeft = out[e.index];
      e.tRight = out[e.index] + e.tw[e.index];
    };

    const paint = () => {
      const n = e.els.length;
      const { out, rtl } = starts(e.w);
      const width = Math.max(HEIGHT * 0.6, e.right - e.left);
      const goal = e.index >= 0 ? e.tw[e.index] : width;
      const thin = clamp(((width - goal) / Math.max(goal, 1)) * 0.22, 0, 0.16);
      pool.style.opacity = e.index < 0 ? "0" : "";
      pool.style.transform = `translate3d(${e.left.toFixed(2)}px, -50%, 0)`;
      pool.style.width = `${width.toFixed(2)}px`;
      pool.style.height = `${(HEIGHT * (1 - thin)).toFixed(2)}px`;
      for (let i = 0; i < n; i++) {
        const el = e.els[i];
        el.style.width = `${e.w[i].toFixed(2)}px`;
        const x0 = out[i];
        const iconStart = rtl ? x0 + e.w[i] - PAD - ICON : x0 + PAD;
        const wet = overlap(iconStart, iconStart + ICON, e.left, e.right);
        el.style.color =
          wet >= 0.999
            ? "var(--brand-foreground)"
            : `color-mix(in oklab, var(--brand-foreground) ${Math.round(wet * 100)}%, var(--miyuki-tab-bar-rest))`;
        e.labels[i].style.opacity = e.alpha[i].toFixed(3);
      }
    };

    const labelCover = (i: number) => {
      const { out, rtl } = starts(e.w);
      const lw = e.labelW[i] ?? 0;
      const x0 = out[i];
      const gap = e.gap[i] ?? GAP;
      const start = rtl ? x0 + e.w[i] - PAD - ICON - gap - lw : x0 + PAD + ICON + gap;
      return overlap(start, start + Math.max(lw, 1), e.left, e.right);
    };

    const integrate = (x: number, v: number, target: number, s: Spring, dt: number) => {
      const nv = v + (s.k * (target - x) - s.c * v) * dt;
      return [x + nv * dt, nv] as const;
    };

    const step = (dt: number) => {
      const still = reduceRef.current;
      const n = e.els.length;
      if (still) {
        for (let i = 0; i < n; i++) {
          e.w[i] = e.tw[i];
          e.wv[i] = 0;
        }
        e.left = e.tLeft;
        e.right = e.tRight;
        e.leftV = 0;
        e.rightV = 0;
      } else {
        for (let i = 0; i < n; i++) {
          [e.w[i], e.wv[i]] = integrate(e.w[i], e.wv[i], e.tw[i], GROW, dt);
        }
        [e.left, e.leftV] = integrate(e.left, e.leftV, e.tLeft, e.leftSpring, dt);
        [e.right, e.rightV] = integrate(e.right, e.rightV, e.tRight, e.rightSpring, dt);
        if (e.right - e.left < HEIGHT * 0.6) {
          const mid = (e.left + e.right) / 2;
          e.left = mid - HEIGHT * 0.3;
          e.right = mid + HEIGHT * 0.3;
        }
      }
      for (let i = 0; i < n; i++) {
        if (i === e.index) {
          const goal = still ? 1 : smooth(0.35, 0.95, labelCover(i));
          e.alpha[i] = Math.min(goal, e.alpha[i] + dt / (still ? 0.16 : 0.12));
        } else {
          e.alpha[i] = Math.max(0, e.alpha[i] - dt / (still ? 0.1 : 0.07));
        }
      }
    };

    const quiet = () => {
      const n = e.els.length;
      for (let i = 0; i < n; i++) {
        if (Math.abs(e.w[i] - e.tw[i]) > 0.05 || Math.abs(e.wv[i]) > 0.5) return false;
        if (Math.abs(e.alpha[i] - (i === e.index ? 1 : 0)) > 0.002) return false;
      }
      return (
        Math.abs(e.left - e.tLeft) < 0.05 &&
        Math.abs(e.right - e.tRight) < 0.05 &&
        Math.abs(e.leftV) < 0.5 &&
        Math.abs(e.rightV) < 0.5
      );
    };

    const settle = () => {
      for (let i = 0; i < e.els.length; i++) {
        e.w[i] = e.tw[i];
        e.wv[i] = 0;
        e.alpha[i] = i === e.index ? 1 : 0;
      }
      e.left = e.tLeft;
      e.right = e.tRight;
      e.leftV = 0;
      e.rightV = 0;
    };

    const tick = (now: number) => {
      const dt = e.last ? clamp((now - e.last) / 1000, 0, 0.05) : 1 / 60;
      e.last = now;
      e.acc += dt;
      let guard = 0;
      while (e.acc >= STEP && guard < 24) {
        step(STEP);
        e.acc -= STEP;
        guard++;
      }
      if (quiet()) {
        settle();
        paint();
        e.raf = 0;
        return;
      }
      paint();
      e.raf = requestAnimationFrame(tick);
    };

    const run = () => {
      if (e.raf) return;
      e.last = 0;
      e.acc = 0;
      e.raf = requestAnimationFrame(tick);
    };

    collect();
    e.rtl = getComputedStyle(list).direction === "rtl";
    const prev = e.index;
    const next = e.els.findIndex((el) => el.dataset.value === selected);
    e.index = next;
    measure();
    aim();
    if (!e.started || next < 0) {
      settle();
      paint();
      e.started = true;
    } else if (prev !== next) {
      const forward = prev < 0 || next > prev;
      const rightLeads = forward !== e.rtl;
      e.rightSpring = rightLeads ? LEAD : TRAIL;
      e.leftSpring = rightLeads ? TRAIL : LEAD;
      paint();
      run();
    } else {
      paint();
      run();
    }

    const ro = new ResizeObserver(() => {
      measure();
      aim();
      if (!e.raf) {
        settle();
        paint();
      }
    });
    for (const label of e.labels) ro.observe(label);
    return () => ro.disconnect();
  }, [engine, selected, count, order]);

  useLayoutEffect(() => {
    setReady(true);
  }, []);

  useEffect(
    () => () => {
      if (engine.raf) cancelAnimationFrame(engine.raf);
      engine.raf = 0;
    },
    [engine],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-miyuki-tab-bar-item]"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0 || items.length === 0) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const n = items.length;
    let next = -1;
    if (event.key === "ArrowRight") next = (i + (rtl ? -1 : 1) + n) % n;
    else if (event.key === "ArrowLeft") next = (i + (rtl ? 1 : -1) + n) % n;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = n - 1;
    if (next < 0) return;
    event.preventDefault();
    items[next].focus();
  };

  return (
    <nav {...props} aria-label={ariaLabel} className={cn("inline-flex max-w-full", className)}>
      <TabBarContext value={{ selected, stop, ready, select }}>
        <div className="relative flex h-14 max-w-full items-center rounded-full border border-border bg-card p-[5px] shadow-lg">
          <span
            ref={poolRef}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-0 h-11 rounded-full bg-brand",
              "shadow-[inset_0_1px_0_rgb(255_255_255/0.16)]",
              !ready && "opacity-0",
            )}
          />
          <ul ref={listRef} onKeyDown={onKeyDown} className="relative flex min-w-0 items-center">
            {children}
          </ul>
        </div>
      </TabBarContext>
    </nav>
  );
}

export function TabBarItem({ value, icon, label, badge, href, className, onClick, ref }: TabBarItemProps) {
  const ctx = useContext(TabBarContext);
  const current = ctx?.selected === value;
  const hasBadge = badge != null && badge !== "" && badge !== 0;

  const content = (
    <>
      <span className="relative flex size-5 shrink-0 items-center justify-center transition-transform duration-100 ease-settle group-active/tab:translate-y-px motion-reduce:transition-none [&_svg]:size-5 [&_svg]:shrink-0">
        {icon}
        {hasBadge && (
          <span
            aria-hidden="true"
            className="absolute -top-[7px] -right-[9px] flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-card"
          >
            {badge}
          </span>
        )}
      </span>
      <span
        data-miyuki-tab-bar-label=""
        className={cn("shrink-0 text-sm font-medium whitespace-nowrap", hasBadge ? "ms-3.5" : "ms-2")}
        style={{ opacity: current ? 1 : 0 }}
      >
        {label}
      </span>
      {hasBadge && <span className="sr-only">{`, ${badge}`}</span>}
    </>
  );

  const shared = {
    "data-miyuki-tab-bar-item": "",
    "data-value": value,
    "aria-current": current ? ("page" as const) : undefined,
    tabIndex: ctx ? (ctx.stop === value ? 0 : -1) : undefined,
    onClick: (event: MouseEvent<HTMLElement>) => {
      onClick?.(event);
      if (!event.defaultPrevented) ctx?.select(value);
    },
    className: cn(
      "group/tab relative flex h-11 shrink-0 cursor-pointer items-center overflow-clip rounded-full ps-[18px] outline-none select-none",
      "[--miyuki-tab-bar-rest:var(--muted-foreground)] hover:[--miyuki-tab-bar-rest:var(--foreground)]",
      "focus-visible:ring-[3px] focus-visible:ring-ring [-webkit-tap-highlight-color:transparent]",
      current ? "pe-5 text-brand-foreground" : "w-14 text-[var(--miyuki-tab-bar-rest)]",
      current && ctx && !ctx.ready && "bg-brand",
      className,
    ),
  };

  return (
    <li className="flex">
      {href != null ? (
        <a {...shared} ref={ref as Ref<HTMLAnchorElement>} href={href}>
          {content}
        </a>
      ) : (
        <button {...shared} ref={ref as Ref<HTMLButtonElement>} type="button">
          {content}
        </button>
      )}
    </li>
  );
}

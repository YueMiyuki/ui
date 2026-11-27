"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  createContext,
  type HTMLAttributes,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, type ButtonProps, composeRenderProps } from "react-aria-components";
import { cn } from "@/lib/utils";

export interface FlyOptions {
  image?: string;
}

export type Fly = (from: Element, options?: FlyOptions) => Promise<void>;

interface Flight {
  id: string;
  middle: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  image?: string;
  done: () => void;
}

interface FlyContextValue {
  fly: Fly;
  pending: number;
  target: RefObject<HTMLElement | null>;
}

const FlyContext = createContext<FlyContextValue | null>(null);

const idle: Fly = () => Promise.resolve();

export function useFlyToCart(): Fly {
  return useContext(FlyContext)?.fly ?? idle;
}

const FLIGHT = 450;
const STEPS = 24;

function centreOf(el: Element, box: HTMLElement) {
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const k = box.offsetWidth > 0 ? b.width / box.offsetWidth : 1;
  return {
    x: (r.left + r.width / 2 - b.left) / k - box.clientLeft,
    y: (r.top + r.height / 2 - b.top) / k - box.clientTop,
  };
}

function Bead({ flight }: { flight: Flight }) {
  const ref = useRef<HTMLSpanElement>(null);
  const size = flight.image ? 28 : 10;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { from, to } = flight;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const lift = Math.min(120, Math.max(40, 24 + dist * 0.25));
    const dx = to.x - from.x;
    const side = from.x > flight.middle ? 1 : -1;
    const cx = from.x + dx * 0.5 - side * Math.max(0, 140 - Math.abs(dx)) * 0.8;
    const cy = Math.min(from.y, to.y) - lift;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const u = 1 - t;
      const x = u * u * from.x + 2 * u * t * cx + t * t * to.x;
      const y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
      const s = 1 - 0.5 * t;
      frames.push({
        offset: t,
        transform: `translate(${(x - size / 2).toFixed(2)}px, ${(y - size / 2).toFixed(2)}px) scale(${s.toFixed(3)})`,
        opacity: Math.min(1, t / 0.08),
      });
    }
    const run = el.animate(frames, { duration: FLIGHT, easing: "cubic-bezier(0.4, 0.05, 0.6, 1)", fill: "forwards" });
    run.onfinish = () => flight.done();
    run.oncancel = () => flight.done();
    return () => {
      run.onfinish = null;
      run.oncancel = null;
      run.cancel();
    };
  }, [flight, size]);

  return flight.image ? (
    <span
      ref={ref}
      className="absolute top-0 left-0 size-7 overflow-clip rounded-full opacity-0 shadow-md ring-2 ring-card will-change-transform"
    >
      <img src={flight.image} alt="" className="size-full object-cover" />
    </span>
  ) : (
    <span
      ref={ref}
      className={cn(
        "absolute top-0 left-0 size-2.5 rounded-full bg-brand opacity-0 shadow-sm will-change-transform",
        "shadow-[inset_0_1px_1px_oklch(1_0_0/0.45),inset_0_-1px_2px_oklch(0.2_0.05_250/0.25)]",
      )}
    />
  );
}

export interface FlyToCartProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function FlyToCart({ className, children, ref, ...props }: FlyToCartProps) {
  const reduce = useReducedMotion() === true;
  const box = useRef<HTMLDivElement | null>(null);
  const target = useRef<HTMLElement | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [pending, setPending] = useState(0);
  const serial = useRef(0);
  const base = useId();

  const fly = useCallback<Fly>(
    (from, options) =>
      new Promise<void>((resolve) => {
        const host = box.current;
        const basket = target.current;
        if (reduce || !host || !basket) {
          resolve();
          return;
        }
        const id = `${base}-${serial.current++}`;
        let landed = false;
        const done = () => {
          if (landed) return;
          landed = true;
          setFlights((all) => all.filter((f) => f.id !== id));
          setPending((p) => Math.max(0, p - 1));
          resolve();
        };
        const to = centreOf(basket, host);
        setPending((p) => p + 1);
        setFlights((all) => [
          ...all,
          {
            id,
            middle: host.clientWidth / 2,
            from: centreOf(from, host),
            to: { x: to.x, y: to.y - 2 },
            image: options?.image,
            done,
          },
        ]);
      }),
    [reduce, base],
  );

  const value = useMemo(() => ({ fly, pending, target }), [fly, pending]);

  const setRefs = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <FlyContext.Provider value={value}>
      <div ref={setRefs} className={cn("relative isolate", className)} {...props}>
        {children}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-visible">
          {flights.map((flight) => (
            <Bead key={flight.id} flight={flight} />
          ))}
        </div>
      </div>
    </FlyContext.Provider>
  );
}

export interface CartBadgeProps extends Omit<ButtonProps, "children"> {
  count: number;
  "aria-label"?: string;
  ref?: Ref<HTMLButtonElement>;
}

const fill = { type: "spring", stiffness: 500, damping: 30 } as const;
const ROLL = 210;
const noun = (n: number) => (n === 1 ? "item" : "items");

function Digit({ char, dir, reduce }: { char: string; dir: number; reduce: boolean }) {
  return (
    <span className="inline-grid overflow-clip">
      <AnimatePresence initial={false} custom={dir}>
        <motion.span
          key={char}
          custom={dir}
          className="col-start-1 row-start-1 text-center"
          variants={{
            enter: (d: number) => (reduce ? { opacity: 0, y: "0%" } : { y: d > 0 ? "100%" : "-100%" }),
            show: {
              y: "0%",
              opacity: 1,
              transition: reduce ? { duration: 0.12 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
            },
            leave: (d: number) =>
              reduce
                ? { opacity: 0, transition: { duration: 0.12 } }
                : { y: d > 0 ? "-100%" : "100%", transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } },
          }}
          initial="enter"
          animate="show"
          exit="leave"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Basket() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-5"
    >
      <path d="M8 10.5C8 7 9.8 4.75 12 4.75C14.2 4.75 16 7 16 10.5" />
      <path d="M3.75 10.5L20.25 10.5" />
      <path d="M5.25 10.5L6.6 17.9C6.8 19 7.6 19.75 8.7 19.75L15.3 19.75C16.4 19.75 17.2 19 17.4 17.9L18.75 10.5" />
      <path d="M10 13.75L10 16.5M14 13.75L14 16.5" />
    </svg>
  );
}

export function CartBadge({ count, "aria-label": ariaLabel = "Basket", className, ref, ...props }: CartBadgeProps) {
  const reduce = useReducedMotion() === true;
  const context = useContext(FlyContext);
  const whole = Math.max(0, Math.round(count));
  const shown = Math.max(0, whole - (context?.pending ?? 0));
  const [face, setFace] = useState({ value: shown, dir: 1 });
  const [rolling, setRolling] = useState(false);
  const [news, setNews] = useState("");
  const iconRef = useRef<HTMLSpanElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const last = useRef(shown);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (rolling || face.value === shown) return;
    const up = shown > face.value;
    if (up && face.value > 0 && !reduce) {
      pillRef.current?.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], {
        duration: 280,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
    setFace({ value: shown, dir: up ? 1 : -1 });
    setRolling(true);
    timer.current = setTimeout(() => setRolling(false), reduce ? 130 : ROLL);
  }, [shown, face.value, rolling, reduce]);

  const setRefs = (el: HTMLButtonElement | null) => {
    if (context) context.target.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  useEffect(() => {
    const before = last.current;
    last.current = shown;
    if (shown <= before) return;
    setNews(`Added to basket, ${shown} ${noun(shown)}`);
    if (reduce) return;
    iconRef.current?.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(2px)", offset: 0.3 }, { transform: "translateY(0)" }],
      { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [shown, reduce]);

  const text = face.value > 99 ? "99+" : String(face.value);
  const chars = text.split("");

  return (
    <>
      <Button
        {...props}
        ref={setRefs}
        aria-label={`${ariaLabel}, ${whole} ${noun(whole)}`}
        className={composeRenderProps(className, (cls) =>
          cn(
            "relative z-20 inline-grid size-10 shrink-0 cursor-default place-items-center rounded-full border border-border-strong bg-card text-foreground shadow-xs outline-none",
            "transition-[transform,background-color,box-shadow] duration-150 ease-settle",
            "data-[hovered]:bg-accent data-[pressed]:scale-[0.96] data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
            "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
            cls,
          ),
        )}
      >
        <span ref={iconRef} className="grid place-items-center">
          <Basket />
        </span>
        <AnimatePresence initial={false}>
          {face.value > 0 ? (
            <motion.span
              key="pill"
              aria-hidden="true"
              className="absolute -top-1.5 -right-1.5 origin-bottom-left"
              initial={reduce ? { opacity: 0 } : { scale: 0, x: -6, y: 6 }}
              animate={{ scale: 1, x: 0, y: 0, opacity: 1, transition: reduce ? { duration: 0.12 } : fill }}
              exit={
                reduce
                  ? { opacity: 0, transition: { duration: 0.12 } }
                  : { scale: 0, x: -6, y: 6, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }
              }
            >
              <span
                ref={pillRef}
                className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] leading-none font-semibold text-brand-foreground tabular-nums ring-2 ring-card"
              >
                {chars.map((char, i) => (
                  <Digit key={chars.length - i} char={char} dir={face.dir} reduce={reduce} />
                ))}
              </span>
            </motion.span>
          ) : null}
        </AnimatePresence>
      </Button>
      <span className="sr-only" aria-live="polite">
        {news}
      </span>
    </>
  );
}

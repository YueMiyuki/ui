"use client";

import { animate, motion, type Transition, useReducedMotion } from "motion/react";
import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { cn } from "@/lib/utils";

export type StepperOrientation = "horizontal" | "vertical";

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const FILL: Transition = { type: "spring", stiffness: 500, damping: 30, mass: 0.6 };
const DRAW: Transition = { duration: 0.16, ease: [0.33, 0, 0.2, 1], delay: 0.1 };
const FADE: Transition = { duration: 0.12, ease: "easeOut" };

interface StepperContextValue {
  base: string;
  ids: string[];
  index: number;
  from: number;
  direction: 1 | -1;
  furthest: number;
  finished: boolean;
  orientation: StepperOrientation;
  linear: boolean;
  value: string;
  shown: string;
  select: (id: string) => void;
  next: () => void;
  back: () => void;
  finish: () => void;
  reveal: () => void;
}

const StepperContext = createContext<StepperContextValue | null>(null);

function useStepper(name: string) {
  const ctx = useContext(StepperContext);
  if (!ctx) throw new Error(`${name} must be used inside a Stepper.`);
  return ctx;
}

const panelId = (base: string, id: string) => `${base}-${id}-panel`;
const titleId = (base: string, id: string) => `${base}-${id}-title`;

export interface StepperProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  orientation?: StepperOrientation;
  linear?: boolean;
}

export function Stepper({
  value: valueProp,
  defaultValue,
  onValueChange,
  orientation = "horizontal",
  linear = true,
  className,
  children,
  ...props
}: StepperProps) {
  const base = useId();
  const items = Children.toArray(children);
  const steps = items.filter((child): child is ReactElement<StepProps> => isValidElement(child) && child.type === Step);
  const panels = items.filter(
    (child): child is ReactElement<StepperPanelProps> => isValidElement(child) && child.type === StepperPanel,
  );
  const rest = items.filter((child) => !steps.includes(child as never) && !panels.includes(child as never));
  const ids = steps.map((step) => step.props.id);
  const idKey = ids.join("\u0000");

  const [own, setOwn] = useState(defaultValue ?? ids[0] ?? "");
  const value = valueProp ?? own;
  const index = Math.max(0, ids.indexOf(value));
  const [trail, setTrail] = useState({ value, index, from: index, direction: 1 as 1 | -1, furthest: index });
  let path = trail;
  if (trail.value !== value) {
    path = {
      value,
      index,
      from: trail.index,
      direction: index >= trail.index ? 1 : -1,
      furthest: Math.max(trail.furthest, index),
    };
    setTrail(path);
  }

  const [finished, setFinished] = useState(false);
  const [shown, setShown] = useState(value);
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  }, [value]);

  const go = useCallback(
    (id: string) => {
      setFinished(false);
      if (id === latest.current) return;
      if (valueProp === undefined) setOwn(id);
      onValueChange?.(id);
    },
    [valueProp, onValueChange],
  );

  const furthest = path.furthest;
  const select = useCallback(
    (id: string) => {
      const i = idKey.split("\u0000").indexOf(id);
      if (i < 0 || (linear && i > furthest)) return;
      go(id);
    },
    [idKey, linear, furthest, go],
  );

  const next = useCallback(() => {
    const list = idKey.split("\u0000");
    const i = list.indexOf(latest.current);
    if (i >= 0 && i < list.length - 1) go(list[i + 1]);
  }, [idKey, go]);

  const back = useCallback(() => {
    const list = idKey.split("\u0000");
    const i = list.indexOf(latest.current);
    if (i > 0) go(list[i - 1]);
  }, [idKey, go]);

  const finish = useCallback(() => setFinished(true), []);
  const reveal = useCallback(() => setShown(latest.current), []);

  const panelIds = panels.map((panel) => panel.props.id);
  const displayed = panelIds.includes(shown) ? shown : value;

  const ctx = useMemo<StepperContextValue>(
    () => ({
      base,
      ids: idKey ? idKey.split("\u0000") : [],
      index,
      from: path.from,
      direction: path.direction,
      furthest,
      finished,
      orientation,
      linear,
      value,
      shown: displayed,
      select,
      next,
      back,
      finish,
      reveal,
    }),
    [
      base,
      idKey,
      index,
      path.from,
      path.direction,
      furthest,
      finished,
      orientation,
      linear,
      value,
      displayed,
      select,
      next,
      back,
      finish,
      reveal,
    ],
  );

  const vertical = orientation === "vertical";

  return (
    <div
      {...props}
      data-orientation={orientation}
      data-finished={finished || undefined}
      className={cn("@container/stepper w-full min-w-0", className)}
    >
      <StepperContext value={ctx}>
        <div className={cn("flex flex-col gap-6", vertical && "@2xl/stepper:flex-row @2xl/stepper:gap-10")}>
          <ol
            className={cn(
              "m-0 flex min-w-0 list-none p-0",
              vertical ? "flex-col @2xl/stepper:w-60 @2xl/stepper:shrink-0" : "items-start",
            )}
          >
            {steps}
          </ol>
          {(panels.length > 0 || rest.length > 0) && (
            <div className="flex min-w-0 flex-1 flex-col gap-6">
              {panels.length > 0 && <PanelFrame>{panels}</PanelFrame>}
              {rest}
            </div>
          )}
        </div>
      </StepperContext>
    </div>
  );
}

export interface StepProps extends Omit<ComponentProps<"li">, "id" | "title"> {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  optional?: boolean | ReactNode;
  error?: boolean;
}

type MarkerState = "done" | "current" | "error" | "ahead";

function Marker({ number, state, reduce }: { number: number; state: MarkerState; reduce: boolean }) {
  const done = state === "done";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-medium tabular-nums",
        "transition-[background-color,color,box-shadow] duration-200 ease-settle",
        state === "ahead" && "bg-muted text-muted-foreground ring-1 ring-border-strong ring-inset",
        state === "current" && "bg-card text-foreground ring-2 ring-primary ring-inset",
        state === "error" && "bg-card text-destructive ring-2 ring-destructive ring-inset",
        done && "bg-card text-foreground",
      )}
    >
      <span>{number}</span>
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <motion.span
          className="absolute inset-0 origin-bottom bg-brand"
          initial={false}
          animate={
            done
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
                  transition: { opacity: FADE, scaleY: { duration: 0, delay: FADE.duration } },
                }
          }
        />
      </span>
      <svg viewBox="0 0 28 28" fill="none" className="absolute inset-0 size-full text-brand-foreground">
        <motion.path
          d="M9.25 14.4 12.6 17.6 18.75 11"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={
            done
              ? {
                  pathLength: 1,
                  opacity: 1,
                  transition: reduce
                    ? { pathLength: { duration: 0 }, opacity: FADE }
                    : { pathLength: DRAW, opacity: { duration: 0.01, delay: DRAW.delay } },
                }
              : {
                  pathLength: reduce ? 1 : 0,
                  opacity: 0,
                  transition: { opacity: FADE, pathLength: { duration: 0, delay: FADE.duration } },
                }
          }
        />
      </svg>
    </span>
  );
}

export function Step({ id, title, description, optional, error = false, className, ...props }: StepProps) {
  const ctx = useStepper("Step");
  const reduce = useReducedMotion() ?? false;
  const index = ctx.ids.indexOf(id);
  const last = index === ctx.ids.length - 1;
  const current = index === ctx.index && !ctx.finished;
  const done = ctx.finished || index < ctx.index;
  const reachable = !ctx.linear || index <= ctx.furthest;
  const vertical = ctx.orientation === "vertical";
  const state: MarkerState = error ? "error" : done ? "done" : current ? "current" : "ahead";
  const filled = ctx.finished || index < ctx.index;
  const delay = Math.max(0, ctx.direction > 0 ? (index - ctx.from) * 0.06 + 0.04 : (ctx.from - 1 - index) * 0.04);
  const note = optional === true ? "Optional" : optional === false ? null : optional;

  const head = cn(
    "relative flex min-w-0 items-start gap-3 rounded-lg text-start outline-none",
    !vertical && "flex-col gap-2 @xl/stepper:flex-row @xl/stepper:gap-3",
  );

  const body = (
    <>
      <Marker number={index + 1} state={state} reduce={reduce} />
      <span className="flex min-w-0 flex-col pt-1">
        <span
          id={titleId(ctx.base, id)}
          className={cn(
            "text-sm leading-5 font-medium transition-colors duration-150",
            error ? "text-destructive" : done || current ? "text-foreground" : "text-muted-foreground",
            reachable && !current && !error && "group-hover/step:text-foreground",
          )}
        >
          {title}
          {note != null && description != null && (
            <>
              {" "}
              <span className="ms-0.5 font-normal text-muted-foreground">{note}</span>
            </>
          )}
        </span>
        {(description ?? note) != null && (
          <span className="text-[13px] leading-5 text-muted-foreground">{description ?? note}</span>
        )}
      </span>
    </>
  );

  return (
    <li
      {...props}
      data-state={state}
      className={cn(
        "relative flex min-w-0",
        vertical ? "pb-6 last:pb-0" : last ? "flex-none" : "flex-1 pe-3 @xl/stepper:pe-0",
        !vertical && "@xl/stepper:items-start",
        className,
      )}
    >
      {reachable ? (
        <button
          type="button"
          aria-current={current ? "step" : undefined}
          aria-controls={panelId(ctx.base, id)}
          onClick={() => ctx.select(id)}
          className={cn(
            head,
            "group/step -m-1.5 cursor-default p-1.5 select-none",
            "transition-[background-color,box-shadow] duration-150 ease-settle",
            "focus-visible:ring-[3px] focus-visible:ring-ring",
            !current && "hover:bg-accent",
          )}
        >
          {body}
        </button>
      ) : (
        <div className={head}>{body}</div>
      )}
      {!last && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none overflow-hidden rounded-full bg-border",
            vertical
              ? "absolute start-[13px] top-[34px] bottom-1.5 w-0.5"
              : "absolute start-9 end-2 top-[13px] h-0.5 @xl/stepper:static @xl/stepper:mx-3 @xl/stepper:mt-[13px] @xl/stepper:min-w-6 @xl/stepper:flex-1",
          )}
        >
          <motion.span
            className={cn(
              "block size-full rounded-full bg-brand",
              vertical ? "origin-top" : "origin-left rtl:origin-right",
            )}
            initial={false}
            animate={
              reduce
                ? { opacity: filled ? 1 : 0, scaleX: 1, scaleY: 1 }
                : vertical
                  ? { scaleY: filled ? 1 : 0, opacity: 1 }
                  : { scaleX: filled ? 1 : 0, opacity: 1 }
            }
            transition={reduce ? FADE : { ...SETTLE, delay }}
          />
        </span>
      )}
    </li>
  );
}

function PanelFrame({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion() ?? false;
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={height == null ? undefined : { height }}
      transition={reduce ? { duration: 0 } : SETTLE}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
      className={cn("min-w-0", moving && "overflow-y-clip")}
    >
      <div ref={inner} className="flow-root">
        {children}
      </div>
    </motion.div>
  );
}

export interface StepperPanelProps extends ComponentProps<"div"> {
  id: string;
}

export function StepperPanel({ id, className, children, ...props }: StepperPanelProps) {
  const ctx = useStepper("StepperPanel");
  const reduce = useReducedMotion() ?? false;
  const { direction: dir } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const active = ctx.value === id;
  const present = ctx.shown === id;
  const seen = useRef(present);
  const leaving = useRef(false);
  const latest = useRef({ direction: ctx.direction, vertical: false, rtl: false, reduce, reveal: ctx.reveal });

  useLayoutEffect(() => {
    latest.current = {
      direction: ctx.direction,
      vertical: ctx.orientation === "vertical",
      rtl: dir === "rtl",
      reduce,
      reveal: ctx.reveal,
    };
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { direction, vertical, rtl, reduce: still, reveal } = latest.current;
    const axis = vertical ? "y" : "x";
    const offset = 8 * direction * (!vertical && rtl ? -1 : 1);
    let stopped = false;
    let controls: ReturnType<typeof animate> | null = null;

    if (present && !active) {
      leaving.current = true;
      controls = animate(el, still ? { opacity: 0 } : { opacity: 0, [axis]: -offset }, {
        duration: still ? 0.1 : 0.12,
        ease: "easeIn",
      });
      controls.then(() => {
        if (!stopped) reveal();
      });
    } else if (present && active && !seen.current) {
      el.style.opacity = "0";
      controls = animate(
        el,
        still ? { opacity: [0, 1] } : { opacity: [0, 1], [axis]: [offset, 0] },
        still ? { duration: 0.12, ease: "easeOut" } : { [axis]: SETTLE, opacity: { duration: 0.2, ease: "easeOut" } },
      );
      leaving.current = false;
    } else if (present && active && leaving.current) {
      controls = animate(
        el,
        { opacity: 1, [axis]: 0 },
        { [axis]: SETTLE, opacity: { duration: 0.16, ease: "easeOut" } },
      );
      leaving.current = false;
    }

    seen.current = present;
    return () => {
      stopped = true;
      if (leaving.current) controls?.stop();
    };
  }, [present, active]);

  return (
    <div
      {...props}
      ref={ref}
      id={panelId(ctx.base, id)}
      role="group"
      aria-labelledby={titleId(ctx.base, id)}
      tabIndex={-1}
      hidden={!present}
      inert={!active}
      className={cn("min-w-0 outline-none", className)}
    >
      {children}
    </div>
  );
}

export interface StepperActionsProps extends ComponentProps<"div"> {
  onNext?: (step: string) => boolean | undefined;
  onFinish?: () => unknown;
  backLabel?: ReactNode;
  nextLabel?: ReactNode;
  finishLabel?: ReactNode;
}

export function StepperActions({
  onNext,
  onFinish,
  backLabel = "Back",
  nextLabel = "Continue",
  finishLabel = "Finish",
  className,
  ...props
}: StepperActionsProps) {
  const ctx = useStepper("StepperActions");
  const [pending, setPending] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const first = ctx.index === 0;
  const last = ctx.index === ctx.ids.length - 1;

  if (ctx.finished) return null;

  function next() {
    if (onNext?.(ctx.value) === false) return;
    ctx.next();
  }

  function back() {
    const refocus = ctx.index === 1 && box.current?.contains(document.activeElement);
    ctx.back();
    if (refocus) requestAnimationFrame(() => forward.current?.focus());
  }

  async function finish() {
    const panel = ctx.value;
    setPending(true);
    try {
      if ((await onFinish?.()) === false) return;
      const refocus = box.current?.contains(document.activeElement);
      ctx.finish();
      if (refocus) requestAnimationFrame(() => document.getElementById(panelId(ctx.base, panel))?.focus());
    } catch {
      return;
    } finally {
      setPending(false);
    }
  }

  return (
    <div {...props} ref={box} className={cn("flex flex-wrap items-center gap-3", className)}>
      {!first && (
        <Button variant="secondary" isDisabled={pending} onPress={back}>
          {backLabel}
        </Button>
      )}
      <Button ref={forward} className="ms-auto" isPending={pending} onPress={last ? finish : next}>
        {last ? finishLabel : nextLabel}
      </Button>
    </div>
  );
}

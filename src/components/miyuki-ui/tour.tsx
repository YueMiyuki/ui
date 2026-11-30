"use client";

import { type AnimationPlaybackControls, animate, useReducedMotion } from "motion/react";
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Modal as AriaModal, Dialog, Heading, ModalOverlay, useLocale } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { cn } from "@/lib/utils";

export type TourPlacement = "top" | "bottom" | "left" | "right";

export interface TourStep {
  target: string | RefObject<Element | null>;
  title: ReactNode;
  description: ReactNode;
  placement?: TourPlacement;
}

export interface TourLabels {
  back: string;
  next: string;
  done: string;
  skip: string;
  progress: (step: number, total: number) => string;
}

export interface TourProps {
  steps: TourStep[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number) => void;
  onFinish?: () => void;
  padding?: number;
  radius?: number;
  labels?: Partial<TourLabels>;
  className?: string;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const GAP = 12;
const EDGE = 12;

const defaults: TourLabels = {
  back: "Back",
  next: "Next",
  done: "Done",
  skip: "Skip",
  progress: (step, total) => `${step} of ${total}`,
};

const keyframes = `
@keyframes miyuki-tour-in { from { opacity: 0; transform: translate(var(--miyuki-tour-dx, 0px), var(--miyuki-tour-dy, 0px)) scale(0.96); } }
@keyframes miyuki-tour-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-tour-fade-in { from { opacity: 0; } }
@keyframes miyuki-tour-fade-out { to { opacity: 0; } }
`;

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
const sides: TourPlacement[] = ["bottom", "top", "right", "left"];

interface Frame {
  hx: number;
  hy: number;
  hw: number;
  hh: number;
  cx: number;
  cy: number;
}

interface Spot extends Frame {
  side: TourPlacement;
  ox: number;
  oy: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function resolve(target: TourStep["target"] | undefined): Element | null {
  if (!target || typeof document === "undefined") return null;
  let el: Element | null = null;
  if (typeof target === "string") {
    try {
      el = document.querySelector(target);
    } catch {
      el = null;
    }
  } else el = target.current;
  if (!el?.isConnected || el.getClientRects().length === 0) return null;
  return el;
}

function seek(steps: TourStep[], from: number, way: number) {
  for (let i = from; i >= 0 && i < steps.length; i += way) if (resolve(steps[i]?.target)) return i;
  return -1;
}

function locate(
  r: DOMRect,
  pad: number,
  card: { w: number; h: number },
  vw: number,
  vh: number,
  prefer?: TourPlacement,
) {
  const hole = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
  const room = {
    top: hole.y - GAP - EDGE,
    bottom: vh - hole.y - hole.h - GAP - EDGE,
    left: hole.x - GAP - EDGE,
    right: vw - hole.x - hole.w - GAP - EDGE,
  };
  const fits = (s: TourPlacement) => (s === "top" || s === "bottom" ? room[s] >= card.h : room[s] >= card.w);
  const order = prefer
    ? [prefer, opposite[prefer], ...sides.filter((s) => s !== prefer && s !== opposite[prefer])]
    : sides;
  const midX = hole.x + hole.w / 2;
  const midY = hole.y + hole.h / 2;
  const alongX = clamp(midX - card.w / 2, EDGE, vw - EDGE - card.w);
  const alongY = clamp(midY - card.h / 2, EDGE, vh - EDGE - card.h);
  const side = order.find(fits);
  let x = alongX;
  let y = alongY;
  let facing: TourPlacement = side ?? (room.bottom >= room.top ? "bottom" : "top");
  if (side === "bottom") y = hole.y + hole.h + GAP;
  else if (side === "top") y = hole.y - GAP - card.h;
  else if (side === "right") x = hole.x + hole.w + GAP;
  else if (side === "left") x = hole.x - GAP - card.w;
  else {
    y = facing === "bottom" ? vh - EDGE - card.h : EDGE;
    facing = facing === "bottom" ? "bottom" : "top";
  }
  const vertical = facing === "top" || facing === "bottom";
  return {
    hx: hole.x,
    hy: hole.y,
    hw: hole.w,
    hh: hole.h,
    cx: x,
    cy: y,
    side: facing,
    ox: vertical ? clamp(midX - x, 0, card.w) : facing === "right" ? 0 : card.w,
    oy: vertical ? (facing === "bottom" ? 0 : card.h) : clamp(midY - y, 0, card.h),
  } satisfies Spot;
}

function inView(r: DOMRect, pad: number) {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  return r.top - pad >= EDGE && r.bottom + pad <= vh - EDGE && r.left - pad >= 0 && r.right + pad <= vw;
}

interface LayerProps {
  step: TourStep;
  index: number;
  count: string;
  first: boolean;
  last: boolean;
  padding: number;
  radius: number;
  labels: TourLabels;
  className?: string;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}

function TourLayer({
  step,
  index,
  count,
  first,
  last,
  padding,
  radius,
  labels,
  className,
  onBack,
  onNext,
  onSkip,
}: LayerProps) {
  const reduce = useReducedMotion() ?? false;
  const { direction } = useLocale();
  const descId = useId();
  const frame = useRef<HTMLDivElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const latest = useRef({ step, padding });
  const geo = useRef<{ from: Frame | null; to: Spot | null; t: number }>({ from: null, to: null, t: 1 });
  const glide = useRef<AnimationPlaybackControls | null>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    latest.current = { step, padding };
  });

  const paint = () => {
    const { from, to, t } = geo.current;
    const h = hole.current;
    const c = card.current;
    if (!to || !h || !c) return;
    const f = from ?? to;
    const mix = (a: number, b: number) => a + (b - a) * t;
    h.style.transform = `translate(${mix(f.hx, to.hx)}px, ${mix(f.hy, to.hy)}px)`;
    h.style.width = `${mix(f.hw, to.hw)}px`;
    h.style.height = `${mix(f.hh, to.hh)}px`;
    c.style.transform = `translate(${mix(f.cx, to.cx)}px, ${mix(f.cy, to.cy)}px)`;
  };

  const shown = (): Frame | null => {
    const { from, to, t } = geo.current;
    if (!to) return null;
    const f = from ?? to;
    const mix = (a: number, b: number) => a + (b - a) * t;
    return {
      hx: mix(f.hx, to.hx),
      hy: mix(f.hy, to.hy),
      hw: mix(f.hw, to.hw),
      hh: mix(f.hh, to.hh),
      cx: mix(f.cx, to.cx),
      cy: mix(f.cy, to.cy),
    };
  };

  const measure = () => {
    const el = resolve(latest.current.step.target);
    const box = frame.current;
    const p = panel.current;
    if (!el || !box || !p) return null;
    const spot = locate(
      el.getBoundingClientRect(),
      latest.current.padding,
      { w: p.offsetWidth, h: p.offsetHeight },
      box.clientWidth,
      box.clientHeight,
      latest.current.step.placement,
    );
    p.style.transformOrigin = `${spot.ox}px ${spot.oy}px`;
    const vertical = spot.side === "top" || spot.side === "bottom";
    p.style.setProperty("--miyuki-tour-dx", vertical ? "0px" : spot.side === "right" ? "-4px" : "4px");
    p.style.setProperty("--miyuki-tour-dy", vertical ? (spot.side === "bottom" ? "-4px" : "4px") : "0px");
    return spot;
  };

  const track = () => {
    const next = measure();
    if (!next) return;
    geo.current.to = next;
    paint();
  };

  useLayoutEffect(() => {
    const el = resolve(step.target);
    if (!el) return;
    const g = geo.current;
    glide.current?.stop();
    const from = shown();
    const visible = inView(el.getBoundingClientRect(), padding);

    if (!placed.current || reduce || !from) {
      placed.current = true;
      if (!visible) el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      g.from = null;
      g.t = 1;
      track();
      return;
    }

    if (!card.current?.contains(document.activeElement)) nextButton.current?.focus();
    g.from = from;
    g.t = 0;
    track();
    let raf = 0;
    const start = () => {
      glide.current = animate(0, 1, {
        ...SETTLE,
        onUpdate: (v) => {
          g.t = v;
          paint();
        },
      });
    };
    if (visible) start();
    else {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
      let last = el.getBoundingClientRect();
      let still = 0;
      let frames = 0;
      const tick = () => {
        const r = el.getBoundingClientRect();
        still = Math.abs(r.top - last.top) < 0.5 && Math.abs(r.left - last.left) < 0.5 ? still + 1 : 0;
        last = r;
        frames += 1;
        track();
        if (still >= 6 || frames > 90) start();
        else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(raf);
  }, [index]);

  useEffect(() => {
    const update = () => track();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const ro = new ResizeObserver(update);
    const el = resolve(step.target);
    if (el) ro.observe(el);
    if (panel.current) ro.observe(panel.current);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      ro.disconnect();
    };
  }, [index]);

  useEffect(() => () => glide.current?.stop(), []);

  return (
    <>
      <div ref={frame} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          ref={hole}
          className={cn(
            "absolute top-0 left-0 [box-shadow:0_0_0_1px_var(--miyuki-tour-rim),0_0_0_9999px_var(--miyuki-tour-dim)]",
            "[--miyuki-tour-dim:color-mix(in_oklab,var(--foreground)_25%,transparent)] [--miyuki-tour-rim:transparent]",
            "dark:[--miyuki-tour-dim:color-mix(in_oklab,var(--background)_60%,transparent)] dark:[--miyuki-tour-rim:color-mix(in_oklab,var(--foreground)_16%,transparent)]",
          )}
          style={{ borderRadius: radius }}
        />
      </div>
      <AriaModal className="contents">
        <div ref={card} className="absolute top-0 left-0">
          <div
            ref={panel}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const forward = (e.key === "ArrowRight") !== (direction === "rtl");
              if (forward && !last) onNext();
              else if (!forward && !first) onBack();
            }}
            className={cn(
              "w-[min(320px,calc(100vw-24px))] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg",
              "animate-[miyuki-tour-in_200ms_cubic-bezier(0.22,1,0.36,1)] group-data-[exiting]/tour:animate-[miyuki-tour-out_120ms_ease-in_forwards]",
              "motion-reduce:animate-[miyuki-tour-fade-in_120ms_ease-out] motion-reduce:group-data-[exiting]/tour:animate-[miyuki-tour-fade-out_100ms_ease-in_forwards]",
              className,
            )}
          >
            <Dialog
              aria-describedby={descId}
              render={(domProps) => <section {...domProps} aria-modal="true" />}
              className="outline-none"
            >
              <div aria-live="polite">
                <div key={index} className="animate-[miyuki-tour-fade-in_160ms_ease-out]">
                  <p className="text-xs leading-4 font-medium text-muted-foreground tabular-nums [text-box:trim-start_cap_alphabetic]">
                    {count}
                  </p>
                  <Heading
                    slot="title"
                    className="mt-2.5 text-[15px] leading-6 font-semibold tracking-[-0.005em] text-foreground"
                  >
                    {step.title}
                  </Heading>
                  <p id={descId} className="mt-1 text-sm leading-[22px] text-pretty text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                {last ? null : (
                  <Button variant="ghost" size="sm" onPress={onSkip} className="-ms-3">
                    {labels.skip}
                  </Button>
                )}
                <div className="ms-auto flex items-center gap-2">
                  {first ? null : (
                    <Button variant="secondary" size="sm" onPress={onBack}>
                      {labels.back}
                    </Button>
                  )}
                  <Button ref={nextButton} size="sm" autoFocus onPress={onNext}>
                    {last ? labels.done : labels.next}
                  </Button>
                </div>
              </div>
            </Dialog>
          </div>
        </div>
      </AriaModal>
    </>
  );
}

export function Tour({
  steps,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  step: stepProp,
  defaultStep = 0,
  onStepChange,
  onFinish,
  padding = 8,
  radius = 12,
  labels,
  className,
}: TourProps) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const [ownStep, setOwnStep] = useState(defaultStep);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState<{ step: number; present: number[] } | null>(null);
  const way = useRef(1);
  const open = openProp ?? ownOpen;
  const step = stepProp ?? ownStep;
  const text = { ...defaults, ...labels };

  if (seen !== open) {
    setSeen(open);
    if (open) {
      setLive(null);
      way.current = 1;
      if (stepProp === undefined) setOwnStep(defaultStep);
    }
  }

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  const setStep = (next: number) => {
    if (stepProp === undefined) setOwnStep(next);
    onStepChange?.(next);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const present: number[] = [];
    steps.forEach((s, i) => {
      if (resolve(s.target)) present.push(i);
    });
    if (present.length === 0) {
      setOpen(false);
      return;
    }
    if (!present.includes(step)) {
      const ahead = seek(steps, step + way.current, way.current);
      const next = ahead === -1 ? seek(steps, step - way.current, -way.current) : ahead;
      setStep(next === -1 ? (present[0] ?? 0) : next);
      return;
    }
    const key = present.join();
    setLive((cur) => (cur && cur.step === step && cur.present.join() === key ? cur : { step, present }));
  });

  const move = (dir: 1 | -1) => {
    if (!live) return;
    const next = seek(steps, live.step + dir, dir);
    if (next !== -1) {
      way.current = dir;
      setStep(next);
    } else if (dir > 0) {
      onFinish?.();
      setOpen(false);
    }
  };

  const current = live ? steps[live.step] : undefined;
  const at = live ? live.present.indexOf(live.step) : -1;

  return (
    <>
      <style href="miyuki-tour" precedence="miyuki">
        {keyframes}
      </style>
      <ModalOverlay
        isOpen={open && live !== null}
        onOpenChange={(next) => {
          if (!next) setOpen(false);
        }}
        isDismissable={false}
        className={cn(
          "group/tour fixed inset-0 z-50 outline-none",
          "data-[entering]:animate-[miyuki-tour-fade-in_200ms_ease-out] data-[exiting]:animate-[miyuki-tour-fade-out_120ms_ease-in_forwards]",
          "motion-reduce:data-[entering]:animate-[miyuki-tour-fade-in_120ms_ease-out] motion-reduce:data-[exiting]:animate-[miyuki-tour-fade-out_100ms_ease-in_forwards]",
        )}
      >
        {live && current ? (
          <TourLayer
            step={current}
            index={live.step}
            count={text.progress(at + 1, live.present.length)}
            first={at <= 0}
            last={at === live.present.length - 1}
            padding={padding}
            radius={radius}
            labels={text}
            className={className}
            onBack={() => move(-1)}
            onNext={() => move(1)}
            onSkip={() => setOpen(false)}
          />
        ) : null}
      </ModalOverlay>
    </>
  );
}

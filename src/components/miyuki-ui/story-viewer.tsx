"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export interface Story {
  id: string;
  image: string;
  alt: string;
  caption?: string;
}

export interface StoryAuthor {
  name: string;
  avatar?: string;
  time?: string;
}

export interface StoryViewerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onChange"> {
  stories: Story[];
  duration?: number;
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  onComplete?: () => void;
  paused?: boolean;
  author?: StoryAuthor;
  "aria-label"?: string;
  ref?: Ref<HTMLDivElement>;
}

const HOLD = 220;
const push = { type: "spring", stiffness: 420, damping: 34 } as const;
const keyframes = "@keyframes miyuki-story-viewer-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }";

const now = () => performance.now();
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function Hint({ side }: { side: "start" | "end" }) {
  const start = side === "start";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-[oklch(0.2_0.03_250/0.42)] opacity-0 shadow-sm",
        "transition-[opacity,translate] duration-200 ease-settle motion-reduce:translate-x-0 motion-reduce:transition-opacity",
        "group-focus-visible/half:translate-x-0 group-focus-visible/half:opacity-100",
        start ? "left-3 translate-x-1" : "right-3 -translate-x-1",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("size-[18px]", !start && "-scale-x-100")}
      >
        <path d="M14.25 6.5L8.75 12L14.25 17.5" />
      </svg>
    </span>
  );
}

export function StoryViewer({
  stories,
  duration = 5000,
  index,
  defaultIndex = 0,
  onIndexChange,
  onComplete,
  paused = false,
  author,
  "aria-label": ariaLabel = "Stories",
  className,
  onKeyDown,
  onPointerDown,
  ref,
  ...props
}: StoryViewerProps) {
  const reduce = useReducedMotion() === true;
  const count = stories.length;
  const last = Math.max(0, count - 1);
  const [ownIndex, setOwnIndex] = useState(defaultIndex);
  const current = clamp(Math.round(index ?? ownIndex), 0, last);
  const story = stories[current] as Story | undefined;

  const [view, setView] = useState({ index: current, dir: 1, round: 0, done: false });
  if (view.index !== current) {
    setView({ index: current, dir: current > view.index ? 1 : -1, round: view.round + 1, done: false });
  }
  const dir = view.dir;
  const done = view.done;

  const [held, setHeld] = useState(false);
  const [halted, setHalted] = useState(false);
  const [visible, setVisible] = useState(true);
  const [news, setNews] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const press = useRef({ at: 0, swallow: false });
  const first = useRef(true);

  const running = !held && !halted && !paused && visible && !done && !reduce && count > 0;

  const go = (next: number) => {
    if (count === 0) return;
    if (next > last) {
      if (!done) {
        setView((v) => ({ ...v, done: true }));
        onComplete?.();
      }
      return;
    }
    if (next < 0 || next === current) {
      setView((v) => ({ ...v, round: v.round + 1, done: false }));
      return;
    }
    if (index === undefined) setOwnIndex(next);
    onIndexChange?.(next);
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const s = stories[current];
    if (s) setNews(`Story ${current + 1} of ${count}. ${s.alt}`);
  }, [current, count, stories]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
    io.observe(el);
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const setRefs = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(e);
    if (e.button !== 0 || !e.isPrimary) return;
    press.current = { at: now(), swallow: false };
    setHeld(true);
    const release = () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      press.current.swallow = now() - press.current.at > HOLD;
      setHeld(false);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  };

  const step = (by: number) => {
    if (press.current.swallow) {
      press.current.swallow = false;
      return;
    }
    if (done && by > 0) return;
    go(current + by);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (!done) go(current + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(current - 1);
    } else if (e.key === " ") {
      e.preventDefault();
      if (e.repeat) return;
      setHalted(!halted);
      setNews(halted ? "Playing" : "Paused");
    }
  };

  const fillFor = (i: number) => {
    if (done || i < current) return "scale-x-100";
    if (i > current) return "scale-x-0";
    return reduce ? "scale-x-100" : null;
  };

  const neighbours = [current - 1, current + 1].filter((i) => i >= 0 && i <= last);

  return (
    <div
      ref={setRefs}
      role="group"
      aria-label={ariaLabel}
      onKeyDown={onKey}
      onKeyUp={(e) => {
        if (e.key === " ") e.preventDefault();
      }}
      onPointerDown={onDown}
      className={cn(
        "relative isolate aspect-[9/16] w-full touch-pan-y overflow-clip rounded-2xl bg-muted text-white shadow-lg select-none [-webkit-touch-callout:none]",
        "has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring",
        className,
      )}
      {...props}
    >
      <style href="miyuki-story-viewer" precedence="miyuki">
        {keyframes}
      </style>

      <AnimatePresence initial={false} custom={dir}>
        {story ? (
          <motion.div
            key={story.id}
            custom={dir}
            className="absolute inset-0 will-change-transform"
            variants={{
              enter: (d: number) => (reduce ? { opacity: 0, x: "0%", zIndex: 1 } : { x: `${d * 100}%`, zIndex: 1 }),
              center: { x: "0%", opacity: 1, zIndex: 1, transition: reduce ? { duration: 0.18 } : push },
              leave: (d: number) =>
                reduce
                  ? { opacity: 1, zIndex: 0, transition: { duration: 0.18 } }
                  : { x: `${d * -33}%`, zIndex: 0, transition: push },
            }}
            initial="enter"
            animate="center"
            exit="leave"
          >
            <img src={story.image} alt={story.alt} draggable={false} className="size-full object-cover" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-[oklch(0.2_0.03_250/0.62)] via-[oklch(0.2_0.03_250/0.24)] to-transparent" />
            {story.caption ? (
              <p className="absolute inset-x-0 bottom-0 px-4 pb-4 text-sm leading-snug font-medium text-pretty text-white [text-box:trim-end_cap_alphabetic] [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]">
                {story.caption}
              </p>
            ) : null}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[oklch(0.16_0.03_250)]"
              variants={{
                enter: { opacity: 0 },
                center: { opacity: 0 },
                leave: { opacity: reduce ? 0 : 0.45, transition: push },
              }}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div aria-hidden="true" className="hidden">
        {neighbours.map((i) => (
          <img key={stories[i].id} src={stories[i].image} alt="" />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-linear-to-b from-[oklch(0.2_0.03_250/0.55)] via-[oklch(0.2_0.03_250/0.2)] to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-3 pt-3">
        <div aria-hidden="true" className="flex gap-1">
          {stories.map((s, i) => {
            const fixed = fillFor(i);
            return (
              <span key={s.id} className="relative h-[3px] flex-1 overflow-clip rounded-full bg-white/30">
                {fixed ? (
                  <span className={cn("absolute inset-0 origin-left rounded-full bg-white", fixed)} />
                ) : (
                  <span
                    key={view.round}
                    className="absolute inset-0 origin-left rounded-full bg-white"
                    style={{
                      animation: `miyuki-story-viewer-fill ${duration}ms linear forwards`,
                      animationPlayState: running ? "running" : "paused",
                    }}
                    onAnimationEnd={() => go(current + 1)}
                  />
                )}
              </span>
            );
          })}
        </div>
        {author ? (
          <div className="mt-3 flex items-center gap-2.5">
            {author.avatar ? (
              <img src={author.avatar} alt="" className="size-8 shrink-0 rounded-full ring-1 ring-white/40" />
            ) : null}
            <div className="min-w-0 [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]">
              <p className="truncate text-sm leading-tight font-medium">{author.name}</p>
              {author.time ? <p className="truncate text-xs leading-tight text-white/75">{author.time}</p> : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="absolute inset-0 z-20 flex">
        <button
          type="button"
          aria-label="Previous story"
          onClick={() => step(-1)}
          className="group/half relative h-full w-1/2 cursor-default outline-none"
        >
          <Hint side="start" />
        </button>
        <button
          type="button"
          aria-label="Next story"
          aria-disabled={done || undefined}
          onClick={() => step(1)}
          className="group/half relative h-full w-1/2 cursor-default outline-none"
        >
          <Hint side="end" />
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {news}
      </span>
    </div>
  );
}

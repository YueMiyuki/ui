"use client";

import { AnimatePresence, cancelFrame, frame, motion, useReducedMotion } from "motion/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button, Slider, SliderThumb, SliderTrack } from "react-aria-components";
import { PlayPauseButton } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export interface MiniPlayerTrack {
  id: string;
  title: string;
  artist: string;
  cover: string;
  duration: number;
  src?: string;
}

export interface MiniPlayerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onChange"> {
  tracks: MiniPlayerTrack[];
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  playing?: boolean;
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  "aria-label"?: string;
  ref?: Ref<HTMLDivElement>;
}

interface Glide {
  from: number;
  t: number;
  span: number;
}

interface Sim {
  pos: number;
  shown: number;
  glide: Glide | null;
  total: number;
  playing: boolean;
  scrub: boolean;
  time: number;
  eq: number[];
  second: number;
}

const SEEK = 5;
const FOLLOW = 0.22;
const DRAIN = 0.42;
const EQ_X = [1.5, 6.5, 11.5, 16.5];
const EQ_BASE = 14.5;
const EQ_REST = [3, 6.5, 1.5, 4.5];
const EQ_WAVES = [
  [7.1, 0.4, 11.3, 1.9],
  [5.3, 2.2, 13.7, 0.3],
  [8.9, 4.1, 6.1, 2.8],
  [6.4, 1.3, 10.1, 3.7],
];

const AWAY = 250;

const settle = { type: "spring", stiffness: 420, damping: 34 } as const;
const now = () => performance.now();
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: number) => String(Math.round(v * 100) / 100);

function clock(seconds: number) {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function SkipIcon({ flip }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("size-[18px]", flip && "-scale-x-100")}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6.5 6.75L14.5 12L6.5 17.25Z" />
      <path d="M17.75 6.5L17.75 17.5" fill="none" />
    </svg>
  );
}

function Slide({
  id,
  dir,
  reduce,
  delay = 0,
  className,
  children,
}: {
  id: string;
  dir: number;
  reduce: boolean;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir}>
      <motion.div
        key={id}
        custom={dir}
        className={className}
        variants={{
          enter: (d: number) => ({ x: reduce ? 0 : d * 14, opacity: 0 }),
          center: { x: 0, opacity: 1, transition: reduce ? { duration: 0.16 } : { ...settle, delay } },
          leave: (d: number) => ({
            x: reduce ? 0 : d * -14,
            opacity: 0,
            transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
          }),
        }}
        initial="enter"
        animate="center"
        exit="leave"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

const control = cn(
  "inline-grid size-9 shrink-0 cursor-default place-items-center rounded-full text-foreground outline-none",
  "transition-[transform,background-color,opacity] duration-150 ease-settle",
  "data-[hovered]:bg-accent data-[pressed]:scale-[0.94] data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
);

export function MiniPlayer({
  tracks,
  index,
  defaultIndex = 0,
  onIndexChange,
  playing,
  defaultPlaying = false,
  onPlayingChange,
  "aria-label": ariaLabel = "Music player",
  className,
  onKeyDown,
  ref,
  ...props
}: MiniPlayerProps) {
  const reduce = useReducedMotion() === true;
  const last = Math.max(0, tracks.length - 1);
  const [ownIndex, setOwnIndex] = useState(defaultIndex);
  const current = clamp(Math.round(index ?? ownIndex), 0, last);
  const track = tracks[current] as MiniPlayerTrack | undefined;
  const [file, setFile] = useState<{ src: string; duration: number }>();
  const fromFile = track?.src && file?.src === track.src ? file.duration : undefined;
  const total = Math.max(0.1, fromFile ?? track?.duration ?? 0.1);
  const [ownPlaying, setOwnPlaying] = useState(defaultPlaying);
  const isPlaying = playing ?? ownPlaying;
  const [view, setView] = useState({ index: current, dir: 1 });
  if (view.index !== current) setView({ index: current, dir: current > view.index ? 1 : -1 });
  const [second, setSecond] = useState(0);
  const [news, setNews] = useState("");

  const [sim] = useState<Sim>(() => ({
    pos: 0,
    shown: 0,
    glide: null,
    total,
    playing: isPlaying,
    scrub: false,
    time: 0,
    eq: [...EQ_REST],
    second: 0,
  }));
  sim.total = total;

  const audioRef = useRef<HTMLAudioElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const eqRefs = useRef<(SVGLineElement | null)[]>([]);
  const shownIndex = useRef(current);
  const hooks = useRef({
    kick: () => {},
    next: () => {},
    setPlaying: (_next: boolean) => {},
    setIndex: (_next: number) => {},
  });
  const kick = () => hooks.current.kick();

  const setPlaying = (next: boolean) => {
    if (next === isPlaying) return;
    if (playing === undefined) setOwnPlaying(next);
    onPlayingChange?.(next);
  };

  const setIndex = (next: number) => {
    const to = clamp(next, 0, last);
    if (to === current) return;
    if (index === undefined) setOwnIndex(to);
    onIndexChange?.(to);
  };

  useEffect(() => {
    hooks.current.setPlaying = setPlaying;
    hooks.current.setIndex = setIndex;
  });

  const seek = (seconds: number, span = FOLLOW) => {
    const next = clamp(seconds, 0, sim.total);
    sim.pos = next;
    sim.glide = { from: sim.shown, t: 0, span };
    sim.second = Math.floor(next);
    const audio = audioRef.current;
    if (audio && track?.src && Math.abs(audio.currentTime - next) > 0.02) audio.currentTime = next;
    setSecond(sim.second);
    kick();
  };

  useLayoutEffect(() => {
    if (shownIndex.current === current) return;
    shownIndex.current = current;
    sim.pos = 0;
    sim.second = 0;
    sim.glide = { from: sim.shown, t: 0, span: DRAIN };
    setSecond(0);
    const t = tracks[current];
    if (t) setNews(`${t.title}, ${t.artist}`);
    hooks.current.kick();
  }, [current, sim, tracks]);

  useEffect(() => {
    sim.playing = isPlaying;
    const audio = audioRef.current;
    if (audio && track?.src) {
      if (isPlaying) {
        if (Math.abs(audio.currentTime - sim.pos) > 0.02) audio.currentTime = sim.pos;
        audio.play().catch(() => hooks.current.setPlaying(false));
      } else {
        audio.pause();
        if (!audio.seeking && audio.currentTime > 0) sim.pos = Math.min(audio.currentTime, sim.total);
      }
    }
    hooks.current.kick();
  }, [isPlaying, sim, track?.src]);

  useEffect(() => {
    let running = false;
    let visible = true;
    let away: ReturnType<typeof setInterval> | undefined;
    let awayAt = 0;
    const heard = { t: -1, age: 0 };
    const still = reduce;
    const card = fillRef.current;

    const next = () => {
      if (!sim.playing) return;
      const at = shownIndex.current;
      sim.pos = 0;
      sim.second = 0;
      sim.glide = { from: sim.shown, t: 0, span: DRAIN };
      setSecond(0);
      if (at < tracks.length - 1) hooks.current.setIndex(at + 1);
      else {
        const audio = audioRef.current;
        if (audio?.src) {
          audio.pause();
          audio.currentTime = 0;
        }
        sim.playing = false;
        hooks.current.setPlaying(false);
      }
    };

    const listen = (audio: HTMLAudioElement, dt: number) => {
      const t = audio.currentTime;
      if (Number.isNaN(t)) return sim.pos;
      if (audio.paused || audio.seeking || audio.readyState < 3 || t !== heard.t) {
        heard.t = t;
        heard.age = 0;
        return t;
      }
      heard.age += dt;
      return Math.max(sim.pos, t + Math.min(heard.age, 0.12) * audio.playbackRate);
    };

    const run = (dt: number) => {
      if (!sim.playing || sim.scrub) return;
      const audio = audioRef.current;
      const heardFile = Boolean(audio?.src && tracks[shownIndex.current]?.src);
      sim.pos = Math.min(audio && heardFile ? listen(audio, dt) : sim.pos + dt, sim.total);
      if (sim.pos >= sim.total && !heardFile) next();
      const s = Math.floor(sim.pos);
      if (s !== sim.second) {
        sim.second = s;
        setSecond(s);
      }
    };

    const step = (dt: number) => {
      sim.time += dt;
      run(dt);
      const goal = sim.pos / sim.total;
      const glide = still ? null : sim.glide;
      if (!glide) sim.shown = goal;
      else {
        glide.t = Math.min(1, glide.t + dt / glide.span);
        sim.shown = glide.from + (goal - glide.from) * (1 - (1 - glide.t) ** 3);
        if (glide.t >= 1) sim.glide = null;
      }
      const ease = 1 - Math.exp(-dt * 16);
      for (let i = 0; i < 4; i++) {
        const [a, p, b, q] = EQ_WAVES[i];
        const wave = 0.6 * Math.sin(a * sim.time + p) + 0.4 * Math.sin(b * sim.time + q);
        const target = sim.playing && !still ? 2.5 + 8.5 * (0.5 + 0.5 * wave) : EQ_REST[i];
        sim.eq[i] = still ? target : sim.eq[i] + (target - sim.eq[i]) * ease;
        if (Math.abs(sim.eq[i] - target) < 0.02) sim.eq[i] = target;
      }
    };

    const paint = () => {
      const shift = `translateX(${num((sim.shown - 1) * 100)}%)`;
      if (fillRef.current) fillRef.current.style.transform = shift;
      if (knobRef.current) knobRef.current.style.transform = shift;
      for (let i = 0; i < 4; i++) eqRefs.current[i]?.setAttribute("y1", num(EQ_BASE - sim.eq[i]));
    };

    const quiet = () => {
      if (sim.playing || sim.scrub || sim.glide) return false;
      if (sim.shown !== sim.pos / sim.total) return false;
      for (let i = 0; i < 4; i++) if (sim.eq[i] !== EQ_REST[i]) return false;
      return true;
    };

    const tick = ({ delta }: { delta: number }) => {
      step(clamp(delta / 1000, 0, 0.05));
      paint();
      if (quiet()) stop();
    };

    const leave = () => {
      if (away !== undefined || !sim.playing) return;
      awayAt = now();
      away = setInterval(() => {
        const t = now();
        run(Math.max(0, (t - awayAt) / 1000));
        awayAt = t;
        if (!sim.playing) home();
      }, AWAY);
    };

    const home = () => {
      if (away === undefined) return;
      clearInterval(away);
      away = undefined;
    };

    const startLoop = () => {
      if (!visible || document.hidden) {
        stop();
        leave();
        return;
      }
      home();
      if (running) return;
      running = true;
      frame.update(tick, true);
    };

    const stop = () => {
      if (!running) return;
      running = false;
      cancelFrame(tick);
    };

    hooks.current.kick = startLoop;
    hooks.current.next = () => {
      next();
      startLoop();
    };
    paint();
    startLoop();

    const io = card
      ? new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? true;
          startLoop();
        })
      : null;
    if (card) io?.observe(card);
    document.addEventListener("visibilitychange", startLoop);

    return () => {
      stop();
      home();
      hooks.current.kick = () => {};
      io?.disconnect();
      document.removeEventListener("visibilitychange", startLoop);
    };
  }, [reduce, sim, tracks]);

  useEffect(() => {
    const audio = audioRef.current;
    const address = track?.src;
    if (!audio || !address) return;
    const onEnded = () => hooks.current.next();
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setFile({ src: address, duration: audio.duration });
    };
    onMeta();
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("loadedmetadata", onMeta);
    if (sim.playing) audio.play().catch(() => hooks.current.setPlaying(false));
    return () => {
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("loadedmetadata", onMeta);
    };
  }, [track?.src, sim]);

  const valueText = `${clock(second)} of ${clock(total)}`;

  useLayoutEffect(() => {
    inputRef.current?.setAttribute("aria-valuetext", valueText);
  });

  const onCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.key !== " ") return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    e.preventDefault();
    setPlaying(!isPlaying);
  };

  const onSeekKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const forward = e.key === "ArrowRight" || e.key === "ArrowUp";
    const back = e.key === "ArrowLeft" || e.key === "ArrowDown";
    if (!forward && !back) return;
    e.preventDefault();
    e.stopPropagation();
    seek(sim.pos + (forward ? SEEK : -SEEK));
  };

  const grab = () => {
    if (sim.scrub) return;
    sim.scrub = true;
    const audio = audioRef.current;
    if (audio && track?.src && !audio.paused) audio.pause();
  };

  const release = () => {
    if (!sim.scrub) return;
    sim.scrub = false;
    const audio = audioRef.current;
    if (audio && track?.src && sim.playing && audio.paused) audio.play().catch(() => hooks.current.setPlaying(false));
    kick();
  };

  const previous = () => {
    if (sim.pos > 3 || current === 0) seek(0, DRAIN);
    else setIndex(current - 1);
  };

  const dir = view.dir;
  const id = track?.id ?? "none";

  return (
    <div
      ref={ref}
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={onCardKeyDown}
      className={cn(
        "w-[280px] max-w-full rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-sm outline-none",
        "focus-visible:ring-[3px] focus-visible:ring-ring",
        className,
      )}
      {...props}
    >
      <div className="flex items-center gap-3">
        <div className="relative size-12 shrink-0">
          <Slide id={id} dir={dir} reduce={reduce} className="absolute inset-0">
            {track ? (
              <img
                src={track.cover}
                alt=""
                draggable={false}
                className="size-12 rounded-md object-cover shadow-xs ring-1 ring-foreground/5 ring-inset"
              />
            ) : (
              <span className="block size-12 rounded-md bg-muted" />
            )}
          </Slide>
        </div>
        <div className="grid min-w-0 flex-1 grid-rows-[20px_18px]">
          <Slide id={id} dir={dir} reduce={reduce} delay={0.02} className="min-w-0">
            <p className="truncate text-sm font-medium leading-5 text-foreground">{track?.title}</p>
          </Slide>
          <Slide id={id} dir={dir} reduce={reduce} delay={0.04} className="min-w-0">
            <p className="truncate text-xs leading-[18px] text-muted-foreground">{track?.artist}</p>
          </Slide>
        </div>
        <svg
          viewBox="0 0 18 16"
          aria-hidden="true"
          className={cn(
            "mr-0.5 h-4 w-[18px] shrink-0 transition-colors duration-300 ease-settle",
            isPlaying ? "text-brand" : "text-muted-foreground/60",
          )}
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
        >
          {EQ_X.map((x, i) => (
            <line
              key={x}
              ref={(el) => {
                eqRefs.current[i] = el;
              }}
              x1={x}
              x2={x}
              y1={num(EQ_BASE - EQ_REST[i])}
              y2={EQ_BASE}
            />
          ))}
        </svg>
      </div>

      <Slider
        aria-label="Position"
        value={second}
        minValue={0}
        maxValue={total}
        step={0.01}
        onChange={(next) => {
          grab();
          seek(next);
        }}
        onChangeEnd={release}
        className="group/seek mt-3"
      >
        <div onKeyDownCapture={onSeekKeys}>
          <SliderTrack className="relative h-4 w-full">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-clip rounded-full bg-muted ring-1 ring-border ring-inset">
              <div
                ref={fillRef}
                className="absolute inset-0 rounded-full bg-brand"
                style={{ transform: "translateX(-100%)" }}
              />
            </div>
            <div
              ref={knobRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ transform: "translateX(-100%)" }}
            >
              <span
                className={cn(
                  "absolute top-1/2 right-0 size-3 translate-x-1/2 -translate-y-1/2 scale-0 rounded-full border border-border-strong bg-white shadow-sm",
                  "ink:border-brand ink:bg-brand-foreground",
                  "transition-transform duration-150 ease-settle motion-reduce:transition-none",
                  "group-hover/seek:scale-100 group-has-[[data-dragging]]/seek:scale-100",
                  "group-has-[[data-focus-visible]]/seek:scale-100 group-has-[[data-focus-visible]]/seek:ring-[3px] group-has-[[data-focus-visible]]/seek:ring-ring",
                )}
              />
            </div>
            <SliderThumb inputRef={inputRef} className="top-1/2 size-0" />
          </SliderTrack>
        </div>
      </Slider>
      <div aria-hidden="true" className="mt-0.5 flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{clock(second)}</span>
        <span>−{clock(Math.max(0, Math.ceil(total) - second))}</span>
      </div>

      <div className="mt-1.5 flex items-center justify-center gap-4">
        <Button aria-label="Previous" onPress={previous} className={control}>
          <SkipIcon flip />
        </Button>
        <PlayPauseButton size={40} playing={isPlaying} onChange={setPlaying} isDisabled={!track} />
        <Button
          aria-label="Next"
          onPress={() => setIndex(current + 1)}
          isDisabled={current >= last}
          className={control}
        >
          <SkipIcon />
        </Button>
      </div>
      <span className="sr-only" aria-live="polite">
        {news}
      </span>
      {track?.src ? <audio ref={audioRef} src={track.src} preload="metadata" className="hidden" /> : null}
    </div>
  );
}

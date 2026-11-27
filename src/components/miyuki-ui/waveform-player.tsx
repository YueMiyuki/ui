"use client";

import { cancelFrame, frame, useReducedMotion } from "motion/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Slider, SliderThumb, SliderTrack } from "react-aria-components";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { PlayPauseButton } from "@/components/miyuki-ui/path-morph";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface WaveformPlayerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onChange"> {
  peaks?: number[];
  seed?: number | string;
  bars?: number;
  duration?: number;
  src?: string;
  playing?: boolean;
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  position?: number;
  defaultPosition?: number;
  onPositionChange?: (seconds: number) => void;
  fine?: boolean | number;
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
  hover: number | null;
  mark: number;
  line: number;
  swell: number[];
  rise: number[];
  bucket: number;
  second: number;
  emitted: number;
  width: number;
  lit: boolean;
  cue: number;
}

const H = 36;
const MID = H / 2;
const MIN_LEN = 1;
const MAX_LEN = 24;
const TOP_LEN = H - 6;
const SEEK = 5;
const FOLLOW = 0.22;
const REWIND = 0.5;

const AWAY = 250;
const PACE = 80;
const HUSH = 160;
const RULE = Array.from({ length: 15 }, (_, i) => i - 7);
const SPANS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];

function pace(log: number[], t: number, d: number, dt: number) {
  const span = Math.min(Math.max(dt, 0), 20);
  log.push(t, d, span);
  while (log.length > 3 && log[0] < t - PACE) log.splice(0, 3);
  let dist = 0;
  let time = 0;
  for (let i = 0; i < log.length; i += 3) {
    dist += log[i + 1];
    time += log[i + 2];
  }
  const avg = time > 0 ? (dist * 1000) / time : 0;
  return { avg, quick: Math.max(avg, (d * 1000) / Math.max(span, 8)) };
}

function approach(v: number, goal: number, dt: number, rate: number) {
  const next = v + (goal - v) * (1 - Math.exp(-dt * rate));
  return Math.abs(next - goal) < 0.01 ? goal : next;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const now = () => performance.now();
const num = (v: number) => String(Math.round(v * 100) / 100);

function clock(seconds: number) {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function voice(seed: number | string, count: number) {
  const rng = createRng(seed);
  const raw: number[] = [];
  while (raw.length < count) {
    const run = rng.int(3, 8);
    const loud = rng.range(0.4, 1);
    for (let k = 0; k < run; k++) {
      const env = Math.sin((Math.PI * (k + 0.5)) / run) ** 0.5;
      raw.push(loud * env * rng.range(0.35, 1));
    }
    const rest = rng() < 0.55 ? rng.int(1, 3) : 0;
    for (let k = 0; k < rest; k++) raw.push(rng.range(0.02, 0.09));
  }
  const soft = raw.slice(0, count).map((v, i, all) => v * 0.8 + ((all[i - 1] ?? v) + (all[i + 1] ?? v)) * 0.1);
  const top = Math.max(...soft, 0.01);
  return soft.map((v) => clamp((v / top) ** 1.35, 0.03, 1));
}

function resample(peaks: number[], count: number) {
  if (peaks.length === count) return peaks.map((p) => clamp(p, 0, 1));
  if (peaks.length > count) {
    return Array.from({ length: count }, (_, i) => {
      const from = Math.floor((i * peaks.length) / count);
      const to = Math.max(from + 1, Math.floor(((i + 1) * peaks.length) / count));
      let top = 0;
      for (let k = from; k < to; k++) top = Math.max(top, peaks[k] ?? 0);
      return clamp(top, 0, 1);
    });
  }
  return Array.from({ length: count }, (_, i) => {
    const at = count > 1 ? (i / (count - 1)) * (peaks.length - 1) : 0;
    const lo = Math.floor(at);
    const hi = Math.min(peaks.length - 1, lo + 1);
    const t = at - lo;
    return clamp((peaks[lo] ?? 0) * (1 - t) + (peaks[hi] ?? 0) * t, 0, 1);
  });
}

export function WaveformPlayer({
  peaks,
  seed = 1,
  bars = 48,
  duration,
  src,
  playing,
  defaultPlaying = false,
  onPlayingChange,
  position,
  defaultPosition = 0,
  onPositionChange,
  fine = true,
  "aria-label": ariaLabel = "Voice note",
  className,
  ref,
  ...props
}: WaveformPlayerProps) {
  const reduce = useReducedMotion() === true;
  const [room, setRoom] = useState(Number.POSITIVE_INFINITY);
  const count = Math.max(2, Math.min(Math.round(bars), room));
  const levels = useMemo(() => (peaks?.length ? resample(peaks, count) : voice(seed, count)), [peaks, seed, count]);
  const lengths = useMemo(() => levels.map((p) => MIN_LEN + p * (MAX_LEN - MIN_LEN)), [levels]);
  const xs = useMemo(
    () => Array.from({ length: count }, (_, i) => `${Math.round(((i + 0.5) / count) * 100000) / 1000}%`),
    [count],
  );

  const [ownPlaying, setOwnPlaying] = useState(defaultPlaying);
  const isPlaying = playing ?? ownPlaying;
  const [fileDuration, setFileDuration] = useState<number>();
  const total = Math.max(0.1, duration ?? fileDuration ?? (src ? 0 : 30));
  const start = clamp(position ?? defaultPosition, 0, total);
  const [value, setValue] = useState(start);
  const [opening] = useState(() => start / total);

  const [sim] = useState<Sim>(() => ({
    pos: start,
    shown: start,
    glide: null,
    total,
    playing: isPlaying,
    scrub: false,
    hover: null,
    mark: 0,
    line: 0,
    swell: [],
    rise: [],
    bucket: Math.floor(start * 4),
    second: Math.floor(start),
    emitted: start,
    width: 0,
    lit: false,
    cue: 0,
  }));
  const lowest = fine === false ? 1 : fine === true ? 0.3 : clamp(fine, 0.05, 1);
  const grip = useRef<{
    id: number;
    last: number;
    at: number;
    from: number;
    held: boolean;
    t: number;
    log: number[];
  } | null>(null);
  const hush = useRef(0);
  const ruleRefs = useRef<(SVGLineElement | null)[]>([]);
  const [scrubbing, setScrubbing] = useState(false);
  const [rtl, setRtl] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const baseRefs = useRef<(SVGLineElement | null)[]>([]);
  const waterRefs = useRef<(SVGLineElement | null)[]>([]);
  const hairRef = useRef<SVGLineElement>(null);
  const cache = useRef<number[]>([]);
  const hooks = useRef({
    kick: () => {},
    paint: () => {},
    finish: () => {},
    setPlaying: (_next: boolean) => {},
    emit: (_seconds: number) => {},
  });

  const kick = () => hooks.current.kick();

  const setPlaying = (next: boolean) => {
    if (next === isPlaying) return;
    if (next && sim.pos >= sim.total - 0.05) seek(0);
    if (playing === undefined) setOwnPlaying(next);
    onPlayingChange?.(next);
  };

  const emit = (seconds: number) => {
    sim.emitted = seconds;
    onPositionChange?.(seconds);
  };

  useEffect(() => {
    hooks.current.setPlaying = setPlaying;
    hooks.current.emit = emit;
  });

  const seek = (seconds: number, announce = true) => {
    const next = clamp(seconds, 0, sim.total);
    sim.pos = next;
    sim.glide = { from: sim.shown, t: 0, span: FOLLOW };
    sim.bucket = Math.floor(next * 4);
    sim.second = Math.floor(next);
    const audio = audioRef.current;
    if (audio && src && Math.abs(audio.currentTime - next) > 0.02) audio.currentTime = next;
    setValue(next);
    if (announce) hooks.current.emit(next);
    kick();
  };

  sim.total = total;

  useEffect(() => {
    if (position == null || Math.abs(position - sim.emitted) < 1e-6) return;
    sim.emitted = position;
    const next = clamp(position, 0, sim.total);
    sim.pos = next;
    sim.glide = { from: sim.shown, t: 0, span: FOLLOW };
    sim.bucket = Math.floor(next * 4);
    sim.second = Math.floor(next);
    const audio = audioRef.current;
    if (audio?.src && Math.abs(audio.currentTime - next) > 0.02) audio.currentTime = next;
    setValue(next);
    hooks.current.kick();
  }, [position, sim]);

  useEffect(() => {
    sim.playing = isPlaying;
    const audio = audioRef.current;
    if (audio && src) {
      if (isPlaying) {
        if (Math.abs(audio.currentTime - sim.pos) > 0.02) audio.currentTime = sim.pos;
        audio.play().catch(() => hooks.current.setPlaying(false));
      } else {
        audio.pause();
        if (!audio.seeking && audio.currentTime > 0) sim.pos = Math.min(audio.currentTime, sim.total);
      }
    }
    hooks.current.kick();
  }, [isPlaying, sim, src]);

  useLayoutEffect(() => {
    if (sim.swell.length !== count) {
      sim.swell = Array.from({ length: count }, () => 0);
      sim.rise = Array.from({ length: count }, () => 0);
    }
    cache.current = [];
    hooks.current.paint();
  }, [count, lengths, sim]);

  useEffect(() => {
    let running = false;
    let visible = true;
    let away: ReturnType<typeof setInterval> | undefined;
    let awayAt = 0;
    const heard = { t: -1, age: 0 };
    const still = reduce;

    const finish = () => {
      if (!sim.playing) return;
      sim.pos = 0;
      sim.glide = { from: sim.shown, t: 0, span: REWIND };
      sim.bucket = 0;
      sim.second = 0;
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setValue(0);
      hooks.current.emit(0);
      hooks.current.setPlaying(false);
      sim.playing = false;
    };

    let ruled = false;

    const paint = () => {
      const n = lengths.length;
      const head = (sim.shown / sim.total) * n;
      const c = cache.current;
      for (let i = 0; i < n; i++) {
        const s = sim.swell[i] ?? 0;
        const r = sim.rise[i] ?? 0;
        const len = Math.min(TOP_LEN, lengths[i] * (1 + 0.3 * s + 0.2 * r) + 2.5 * s + 3 * r);
        const fill = clamp(head - i, 0, 1);
        const core = fill * len;
        const k = i * 4;
        const base = baseRefs.current[i];
        const water = waterRefs.current[i];
        if (base) {
          if (c[k] === undefined || Math.abs(c[k] - len) > 0.01) {
            base.setAttribute("y1", num(MID - len / 2));
            base.setAttribute("y2", num(MID + len / 2));
            c[k] = len;
          }
          const op = fill >= 1 ? 0 : 1;
          if (c[k + 1] !== op) {
            base.setAttribute("opacity", String(op));
            c[k + 1] = op;
          }
        }
        if (water) {
          if (c[k + 2] === undefined || Math.abs(c[k + 2] - core) > 0.01) {
            water.setAttribute("y1", num(MID - core / 2));
            water.setAttribute("y2", num(MID + core / 2));
            c[k + 2] = core;
          }
          const op = Math.round(Math.min(1, fill * 8) * 100) / 100;
          if (c[k + 3] !== op) {
            water.setAttribute("opacity", String(op));
            c[k + 3] = op;
          }
        }
      }
      const hair = hairRef.current;
      if (hair) {
        const x = `${Math.round(sim.mark * 100000) / 1000}%`;
        hair.setAttribute("x1", x);
        hair.setAttribute("x2", x);
        hair.setAttribute("opacity", num(sim.line));
      }
      const w = sim.width;
      const marks = ruleRefs.current;
      if (marks.length && w > 0 && (sim.cue > 0 || ruled)) {
        ruled = sim.cue > 0;
        const per = w / sim.total;
        const gap = (SPANS.find((s) => s * per >= 4) ?? SPANS[SPANS.length - 1]) * per;
        const at = sim.mark * w;
        const reach = Math.max(26, gap * 1.6) * (still ? 1 : 0.4 + 0.6 * sim.cue);
        const base = Math.floor(at / gap);
        for (let j = 0; j < RULE.length; j++) {
          const line = marks[j];
          if (!line) continue;
          const x = (base + RULE[j]) * gap;
          const u = (x - at) / reach;
          const op = x >= -0.5 && x <= w + 0.5 && Math.abs(u) < 1 ? sim.cue * (1 - u * u) ** 2 : 0;
          const px = String(Math.round(x - 0.5) + 0.5);
          line.setAttribute("x1", px);
          line.setAttribute("x2", px);
          line.setAttribute("opacity", num(op));
        }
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

    const advance = (dt: number) => {
      const audio = audioRef.current;
      if (!sim.playing || sim.scrub) return;
      sim.pos = Math.min(audio && src ? listen(audio, dt) : sim.pos + dt, sim.total);
      if (sim.pos >= sim.total && !(audio && src)) finish();
      if (!sim.playing) return;
      const bucket = Math.floor(sim.pos * 4);
      if (bucket !== sim.bucket) {
        sim.bucket = bucket;
        hooks.current.emit(sim.pos);
      }
      const second = Math.floor(sim.pos);
      if (second !== sim.second) {
        sim.second = second;
        setValue(sim.pos);
      }
    };

    const step = (dt: number) => {
      advance(dt);
      const glide = still ? null : sim.glide;
      if (!glide) sim.shown = sim.pos;
      else {
        glide.t = Math.min(1, glide.t + dt / glide.span);
        sim.shown = glide.from + (sim.pos - glide.from) * (1 - (1 - glide.t) ** 3);
        if (glide.t >= 1) sim.glide = null;
      }

      const focused = thumbRef.current?.hasAttribute("data-focus-visible") ?? false;
      const marked = sim.scrub || sim.hover == null ? (sim.scrub || focused ? sim.pos / sim.total : null) : sim.hover;
      if (marked != null) sim.mark = marked;
      const lineGoal = marked != null ? 1 : 0;
      sim.line = still ? lineGoal : sim.line + (lineGoal - sim.line) * (1 - Math.exp(-dt * 22));
      if (Math.abs(sim.line - lineGoal) < 0.01) sim.line = lineGoal;
      sim.cue = still ? Number(sim.lit) : approach(sim.cue, Number(sim.lit), dt, sim.lit ? 16 : 30);

      const n = lengths.length;
      const head = (sim.shown / sim.total) * n;
      const hover = sim.hover == null ? null : (sim.scrub ? sim.pos / sim.total : sim.hover) * n;
      const ease = 1 - Math.exp(-dt * 13);
      for (let i = 0; i < n; i++) {
        const c = i + 0.5;
        const swellGoal = !still && sim.playing ? Math.exp(-((c - head) ** 2) / 1.3) : 0;
        const riseGoal = !still && hover != null ? Math.exp(-((c - hover) ** 2) / 10) : 0;
        sim.swell[i] += (swellGoal - sim.swell[i]) * ease;
        sim.rise[i] += (riseGoal - sim.rise[i]) * ease;
        if (Math.abs(sim.swell[i] - swellGoal) < 0.002) sim.swell[i] = swellGoal;
        if (Math.abs(sim.rise[i] - riseGoal) < 0.002) sim.rise[i] = riseGoal;
      }
    };

    const quiet = () => {
      if (sim.playing || sim.scrub || sim.glide) return false;
      if (sim.cue !== Number(sim.lit)) return false;
      if (sim.shown !== sim.pos) return false;
      if (sim.line !== 0 && sim.line !== 1) return false;
      for (let i = 0; i < sim.swell.length; i++) if (sim.swell[i] !== 0) return false;
      if (sim.hover == null) {
        for (let i = 0; i < sim.rise.length; i++) if (sim.rise[i] !== 0) return false;
        return true;
      }
      const n = lengths.length;
      const hover = sim.hover * n;
      for (let i = 0; i < n; i++) {
        if (Math.abs(sim.rise[i] - Math.exp(-((i + 0.5 - hover) ** 2) / 10)) > 0.002 && !still) return false;
      }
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
        advance(Math.max(0, (t - awayAt) / 1000));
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
    hooks.current.paint = paint;
    hooks.current.finish = () => {
      finish();
      startLoop();
    };
    paint();
    startLoop();

    const root = hairRef.current?.ownerSVGElement;
    const io = root
      ? new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? true;
          startLoop();
        })
      : null;
    if (root) io?.observe(root);
    document.addEventListener("visibilitychange", startLoop);

    return () => {
      stop();
      home();
      hooks.current.kick = () => {};
      io?.disconnect();
      document.removeEventListener("visibilitychange", startLoop);
    };
  }, [reduce, lengths, sim, src]);

  useEffect(() => {
    const track = hairRef.current?.ownerSVGElement;
    if (!track) return;
    const ro = new ResizeObserver(() => {
      const width = track.clientWidth;
      sim.width = width;
      if (width > 0) setRoom(Math.max(2, Math.floor((width + 2) / 5)));
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setFileDuration(audio.duration);
    };
    const onEnded = () => hooks.current.finish();
    onMeta();
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnded);
    };
  }, [src, sim]);

  const valueText = `${clock(value)} of ${clock(total)}`;

  useLayoutEffect(() => {
    inputRef.current?.setAttribute("aria-valuetext", valueText);
  });

  const fraction = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!(rect.width > 0)) return 0;
    return clamp((rtl ? rect.right - e.clientX : e.clientX - rect.left) / rect.width, 0, 1);
  };

  const release = () => {
    if (!sim.scrub) return;
    sim.scrub = false;
    const audio = audioRef.current;
    if (audio && src && sim.playing && audio.paused) audio.play().catch(() => hooks.current.setPlaying(false));
    kick();
  };

  useEffect(() => () => window.clearTimeout(hush.current), []);

  useLayoutEffect(() => {
    const svg = hairRef.current?.ownerSVGElement;
    if (svg) setRtl(getComputedStyle(svg).direction === "rtl");
  }, []);

  const light = (on: boolean) => {
    window.clearTimeout(hush.current);
    if (sim.lit === on) return;
    sim.lit = on;
    kick();
  };

  const wait = () => {
    window.clearTimeout(hush.current);
    if (lowest < 1) hush.current = window.setTimeout(() => light(true), HUSH);
  };

  const onScrubStart = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.button !== 0 || grip.current) return;
    if (e.pointerType === "mouse" && (e.altKey || e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    inputRef.current?.focus({ preventScroll: true });
    const dir = getComputedStyle(el).direction === "rtl";
    if (dir !== rtl) setRtl(dir);
    sim.scrub = true;
    setScrubbing(true);
    const audio = audioRef.current;
    if (audio && src && !audio.paused) audio.pause();
    const rect = el.getBoundingClientRect();
    const at = rect.width > 0 ? clamp((dir ? rect.right - e.clientX : e.clientX - rect.left) / rect.width, 0, 1) : 0;
    const held = e.pointerType === "touch";
    grip.current = { id: e.pointerId, last: e.clientX, at, from: sim.pos, held, t: e.timeStamp, log: [] };
    if (!held) seek(at * sim.total);
    wait();
  };

  const onScrubMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const el = e.currentTarget;
    const width = el.getBoundingClientRect().width;
    const moved = (e.clientX - g.last) * (rtl ? -1 : 1);
    g.last = e.clientX;
    if (!moved || !width) return;
    if (g.held) {
      g.held = false;
      seek(g.at * sim.total);
    }
    const { avg, quick } = pace(
      g.log,
      e.timeStamp,
      (Math.abs(moved) * Math.max(1, el.offsetWidth)) / width,
      e.timeStamp - g.t,
    );
    g.t = e.timeStamp;
    if (lowest < 1) {
      light(sim.lit ? avg < 170 && quick < 260 : quick < 130);
      wait();
    }
    g.at += (moved / width) * (lowest < 1 ? pointerGain(quick, lowest) : 1);
    const next = clamp(g.at, 0, 1) * sim.total;
    if (next !== sim.pos) seek(next);
  };

  const onScrubEnd = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    grip.current = null;
    if (e.type === "pointercancel") {
      if (!g.held) seek(g.from);
    } else if (g.held) seek(g.at * sim.total);
    light(false);
    setScrubbing(false);
    release();
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    sim.hover = fraction(e);
    kick();
  };

  const onPointerLeave = () => {
    sim.hover = null;
    kick();
  };

  const onKeyDownCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    const forward = e.key === "ArrowUp" || e.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const back = e.key === "ArrowDown" || e.key === (rtl ? "ArrowRight" : "ArrowLeft");
    if (forward || back) {
      e.preventDefault();
      e.stopPropagation();
      seek(sim.pos + (forward ? SEEK : -SEEK));
    } else if (e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      setPlaying(!isPlaying);
    }
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label={ariaLabel}
      className={cn("flex w-full min-w-0 items-center gap-3", className)}
      {...props}
    >
      <PlayPauseButton size={36} playing={isPlaying} onChange={setPlaying} />
      <Slider
        aria-label="Position"
        value={value}
        minValue={0}
        maxValue={total}
        step={0.01}
        onChange={(next) => seek(next)}
        onChangeEnd={release}
        className="min-w-0 flex-1"
      >
        <div
          onKeyDownCapture={onKeyDownCapture}
          className="-mx-1 rounded-md px-1 has-[[data-focus-visible]]:ring-[3px] has-[[data-focus-visible]]:ring-ring"
        >
          <SliderTrack
            className="relative h-9 w-full"
            style={{ touchAction: "pan-y" }}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 touch-pan-y"
              onPointerDown={onScrubStart}
              onPointerMove={onScrubMove}
              onPointerUp={onScrubEnd}
              onPointerCancel={onScrubEnd}
              onLostPointerCapture={onScrubEnd}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            />
            <svg
              aria-hidden="true"
              className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", rtl && "-scale-x-100")}
            >
              <g className="text-foreground/25" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
                {xs.map((x, i) => (
                  <line
                    key={x}
                    ref={(el) => {
                      baseRefs.current[i] = el;
                    }}
                    x1={x}
                    x2={x}
                    y1={num(MID - lengths[i] / 2)}
                    y2={num(MID + lengths[i] / 2)}
                    opacity={opening * count - i >= 1 ? 0 : 1}
                  />
                ))}
              </g>
              <g className="text-brand" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
                {xs.map((x, i) => (
                  <line
                    key={x}
                    ref={(el) => {
                      waterRefs.current[i] = el;
                    }}
                    x1={x}
                    x2={x}
                    y1={num(MID - (clamp(opening * count - i, 0, 1) * lengths[i]) / 2)}
                    y2={num(MID + (clamp(opening * count - i, 0, 1) * lengths[i]) / 2)}
                    opacity={Math.min(1, clamp(opening * count - i, 0, 1) * 8)}
                  />
                ))}
              </g>
              <line
                ref={hairRef}
                x1="0%"
                x2="0%"
                y1={1}
                y2={H - 1}
                opacity={0}
                stroke="currentColor"
                strokeWidth={1}
                shapeRendering="crispEdges"
                className="text-foreground/55"
              />
              {lowest < 1 && (
                <g className="text-brand" stroke="currentColor" strokeWidth={1} shapeRendering="crispEdges">
                  {RULE.map((j, slot) => (
                    <line
                      key={j}
                      ref={(el) => {
                        ruleRefs.current[slot] = el;
                      }}
                      x1={0}
                      x2={0}
                      y1={H - 2}
                      y2={H}
                      opacity={0}
                    />
                  ))}
                </g>
              )}
            </svg>
            <SliderThumb ref={thumbRef} inputRef={inputRef} onFocusChange={kick} className="top-1/2 size-0" />
          </SliderTrack>
        </div>
      </Slider>
      <span aria-hidden="true" className="shrink-0 text-xs text-muted-foreground tabular-nums">
        <span className={cn("transition-colors duration-150", scrubbing ? "text-brand-strong" : "text-foreground")}>
          {clock(value)}
        </span>{" "}
        / {clock(total)}
      </span>
      {src ? <audio ref={audioRef} src={src} preload="metadata" className="hidden" /> : null}
    </div>
  );
}

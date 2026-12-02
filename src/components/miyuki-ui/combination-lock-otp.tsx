"use client";

import { CircleAlert } from "lucide-react";
import { AnimatePresence, animate, motion, type Transition, useReducedMotion } from "motion/react";
import {
  type ChangeEvent,
  type ComponentProps,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { MorphPath } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

const FACES = 11;
const STEP = 360 / FACES;
const RADIUS = 15 / Math.tan(Math.PI / FACES);
const SPIN_MS = 700;
const SPIN_GAP = 70;
const ROCK_MS = 380;
const ROCK_GAP = 30;
const FADE_MS = 150;
const LIFT_Y = 4.5;
const TILT = 7;
const ROCK = [0, 10, -8, 5, 0];
const RATTLE = [0, -10, 8, -5, 0];
const KEYHOLE = "M12 14.6L12 15.6L12 17.6";
const CHECK = "M9.4 16.1L11.3 18L14.8 14.4";
const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const drumTransform = (angle: number) => `translateZ(${r3(-RADIUS)}px) rotateX(${r3(angle)}deg)`;
const liftTransform = (x: number) => `translate(0 ${r3(-LIFT_Y * x)}) rotate(${r3(-TILT * x)} 8 17)`;
const FACE_TRANSFORMS = Array.from(
  { length: FACES },
  (_, k) => `rotateX(${r3(-k * STEP)}deg) translateZ(${r3(RADIUS)}px)`,
);

const keyframes = `
@keyframes miyuki-combination-lock-otp-blink { 0%, 45% { opacity: 1; } 55%, 95% { opacity: 0; } 100% { opacity: 1; } }
`;

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (t: number) => ((ax * t + bx) * t + cx) * t;
  const y = (t: number) => ((ay * t + by) * t + cy) * t;
  return (p: number) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = p;
    for (let i = 0; i < 24; i++) {
      if (x(t) < p) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return y(t);
  };
}

const SPIN_EASE = bezier(0.3, 0, 0.2, 1);

function keys(values: number[], t: number) {
  const span = values.length - 1;
  const at = Math.max(0, Math.min(1, t)) * span;
  const i = Math.min(span - 1, Math.floor(at));
  const f = at - i;
  return values[i] + (values[i + 1] - values[i]) * (0.5 - Math.cos(f * Math.PI) / 2);
}

function faceAngle(face: number, from: number) {
  const a = face * STEP;
  if (face === 0) return a + 360 * Math.round((from - a) / 360);
  return a + 360 * Math.ceil((from - STEP / 2 - a) / 360);
}

function dampingFor(distance: number) {
  const ratio = Math.min(0.076, 4 / Math.max(1, distance));
  const ln = Math.log(ratio);
  const zeta = -ln / Math.sqrt(Math.PI * Math.PI + ln * ln);
  return Math.max(22, 2 * zeta * Math.sqrt(300));
}

type Tone = "ink" | "success" | "error";

interface Wheel {
  angle: number;
  vel: number;
  target: number;
  face: number;
  damping: number;
  spin: { at: number; from: number; to: number; live: boolean } | null;
  rock: number;
  fade: { at: number; swapped: boolean } | null;
  tone: Tone;
  toneAt: number;
  shown: string;
}

interface Lock {
  wheels: Wheel[];
  drums: (HTMLElement | null)[];
  clips: (HTMLElement | null)[];
  notches: (HTMLElement | null)[];
  shackle: SVGGElement | null;
  hang: SVGGElement | null;
  lift: { x: number; v: number; to: number };
  rattle: number;
  clock: number;
  last: number;
  raf: number;
  visible: boolean;
  onLanded: () => void;
  drumRefs: ((el: HTMLElement | null) => void)[];
  clipRefs: ((el: HTMLElement | null) => void)[];
}

function makeWheel(face: number, tone: Tone): Wheel {
  const angle = face * STEP;
  return {
    angle,
    vel: 0,
    target: angle,
    face,
    damping: 22,
    spin: null,
    rock: -1,
    fade: null,
    tone,
    toneAt: -1,
    shown: "",
  };
}

function createLock(faces: number[], tone: Tone, open: boolean, onLanded: () => void): Lock {
  return {
    wheels: faces.map((f) => makeWheel(f, tone)),
    drums: [],
    clips: [],
    notches: [],
    shackle: null,
    hang: null,
    lift: { x: open ? 1 : 0, v: 0, to: open ? 1 : 0 },
    rattle: -1,
    clock: 0,
    last: -1,
    raf: 0,
    visible: true,
    onLanded,
    drumRefs: [],
    clipRefs: [],
  };
}

function drumRef(lock: Lock, i: number) {
  lock.drumRefs[i] ??= (el) => {
    lock.drums[i] = el;
    const w = lock.wheels[i];
    if (el && w) {
      w.shown = drumTransform(w.angle);
      el.style.transform = w.shown;
      el.setAttribute("data-tone", w.tone);
    }
  };
  return lock.drumRefs[i];
}

function clipRef(lock: Lock, i: number) {
  lock.clipRefs[i] ??= (el) => {
    lock.clips[i] = el;
  };
  return lock.clipRefs[i];
}

function setTone(lock: Lock, i: number, tone: Tone) {
  lock.wheels[i].tone = tone;
  lock.drums[i]?.setAttribute("data-tone", tone);
}

function setNotch(lock: Lock, i: number, lit: boolean) {
  lock.notches[i]?.toggleAttribute("data-lit", lit);
}

function drawWheel(lock: Lock, i: number, offset: number) {
  const w = lock.wheels[i];
  const t = drumTransform(w.angle + offset);
  if (t === w.shown) return;
  w.shown = t;
  const el = lock.drums[i];
  if (el) el.style.transform = t;
}

function drawLift(lock: Lock) {
  const el = lock.shackle;
  if (!el) return;
  if (Math.abs(lock.lift.x) < 1e-4) el.removeAttribute("transform");
  else el.setAttribute("transform", liftTransform(lock.lift.x));
}

function stepWheel(lock: Lock, i: number, now: number, dt: number) {
  const w = lock.wheels[i];
  if (w.toneAt >= 0 && now >= w.toneAt) {
    w.toneAt = -1;
    setTone(lock, i, "error");
  }
  let offset = 0;
  if (w.rock >= 0) {
    const t = (now - w.rock) / ROCK_MS;
    if (t >= 1) w.rock = -1;
    else if (t > 0) offset = keys(ROCK, t);
  }
  if (w.fade) {
    const t = (now - w.fade.at) / FADE_MS;
    if (t >= 0.5 && !w.fade.swapped) {
      w.fade.swapped = true;
      w.angle = w.target;
      w.vel = 0;
    }
    const clip = lock.clips[i];
    if (t >= 1) {
      w.fade = null;
      if (clip) clip.style.opacity = "";
    } else if (clip) clip.style.opacity = String(r3(Math.abs(1 - 2 * Math.max(0, t))));
  } else if (w.spin && now >= w.spin.at) {
    const spin = w.spin;
    if (!spin.live) {
      spin.live = true;
      spin.from = w.angle;
      spin.to = faceAngle(w.face, w.angle) + 360;
    }
    const t = Math.min(1, (now - spin.at) / SPIN_MS);
    const next = spin.from + (spin.to - spin.from) * SPIN_EASE(t);
    if (dt > 0) w.vel = (next - w.angle) / dt;
    w.angle = next;
    if (t >= 1) {
      w.spin = null;
      w.angle = spin.to;
      w.target = spin.to;
      w.vel = 0;
      setTone(lock, i, "success");
      if (i === 0) setNotch(lock, 0, true);
      if (i === lock.wheels.length - 1) {
        setNotch(lock, 1, true);
        lock.onLanded();
      }
    }
  } else if (w.angle !== w.target || w.vel !== 0) {
    let left = dt;
    while (left > 0) {
      const h = Math.min(left, 1 / 240);
      w.vel += (-300 * (w.angle - w.target) - w.damping * w.vel) * h;
      w.angle += w.vel * h;
      left -= h;
    }
    if (Math.abs(w.angle - w.target) < 0.02 && Math.abs(w.vel) < 0.5) {
      w.angle = w.target;
      w.vel = 0;
    }
  }
  drawWheel(lock, i, offset);
  return w.rock >= 0 || w.fade != null || w.spin != null || w.toneAt >= 0 || w.angle !== w.target || w.vel !== 0;
}

function frame(lock: Lock, ts: number) {
  lock.raf = 0;
  const dt = lock.last < 0 ? 0 : Math.min(64, Math.max(0, ts - lock.last));
  lock.last = ts;
  lock.clock += dt;
  const now = lock.clock;
  const s = dt / 1000;
  let busy = false;
  for (let i = 0; i < lock.wheels.length; i++) if (stepWheel(lock, i, now, s)) busy = true;

  const lift = lock.lift;
  if (lift.x !== lift.to || lift.v !== 0) {
    let left = s;
    while (left > 0) {
      const h = Math.min(left, 1 / 240);
      lift.v += (-500 * (lift.x - lift.to) - 18 * lift.v) * h;
      lift.x += lift.v * h;
      left -= h;
    }
    if (Math.abs(lift.x - lift.to) < 0.001 && Math.abs(lift.v) < 0.01) {
      lift.x = lift.to;
      lift.v = 0;
    }
    drawLift(lock);
    busy = true;
  }

  if (lock.rattle >= 0) {
    const t = (now - lock.rattle) / ROCK_MS;
    const hang = lock.hang;
    if (t >= 1) {
      lock.rattle = -1;
      hang?.removeAttribute("transform");
    } else {
      hang?.setAttribute("transform", `rotate(${r3(keys(RATTLE, t))} 12 3)`);
      busy = true;
    }
  }

  if (busy && lock.visible) lock.raf = requestAnimationFrame((t) => frame(lock, t));
  else lock.last = -1;
}

function kick(lock: Lock) {
  if (lock.raf || !lock.visible) return;
  lock.raf = requestAnimationFrame((t) => frame(lock, t));
}

function halt(lock: Lock) {
  if (lock.raf) cancelAnimationFrame(lock.raf);
  lock.raf = 0;
  lock.last = -1;
}

function setFaces(lock: Lock, faces: number[], reduce: boolean) {
  while (lock.wheels.length < faces.length) lock.wheels.push(makeWheel(0, "ink"));
  lock.wheels.length = faces.length;
  faces.forEach((face, i) => {
    const w = lock.wheels[i];
    if (w.face === face) return;
    w.face = face;
    w.spin = null;
    w.target = faceAngle(face, w.angle);
    if (reduce) {
      if (!w.fade || w.fade.swapped) w.fade = { at: lock.clock, swapped: false };
    } else w.damping = dampingFor(Math.abs(w.target - w.angle));
  });
  kick(lock);
}

function succeed(lock: Lock, reduce: boolean) {
  lock.wheels.forEach((w, i) => {
    if (reduce) setTone(lock, i, "success");
    else w.spin = { at: lock.clock + i * SPIN_GAP, from: 0, to: 0, live: false };
  });
  if (reduce) {
    setNotch(lock, 0, true);
    setNotch(lock, 1, true);
    lock.onLanded();
  }
  kick(lock);
}

function fail(lock: Lock, reduce: boolean) {
  lock.wheels.forEach((w, i) => {
    if (reduce) setTone(lock, i, "error");
    else {
      w.rock = lock.clock + i * ROCK_GAP;
      w.toneAt = w.rock;
    }
  });
  if (!reduce) lock.rattle = lock.clock;
  kick(lock);
}

function relax(lock: Lock) {
  lock.wheels.forEach((w, i) => {
    if (w.spin) {
      w.spin = null;
      w.target = faceAngle(w.face, w.angle);
      w.damping = dampingFor(Math.abs(w.target - w.angle));
    }
    w.toneAt = -1;
    setTone(lock, i, "ink");
  });
  setNotch(lock, 0, false);
  setNotch(lock, 1, false);
  kick(lock);
}

function setLift(lock: Lock, open: boolean, reduce: boolean) {
  const to = open ? 1 : 0;
  if (lock.lift.to === to && !reduce) return;
  lock.lift.to = to;
  if (reduce) {
    lock.lift.x = to;
    lock.lift.v = 0;
    drawLift(lock);
    return;
  }
  kick(lock);
}

function sanitize(raw: string, length: number) {
  return Array.from(raw.normalize("NFKC").replace(/\D/g, "")).slice(0, length).join("");
}

function toneOf(status: CombinationLockOTPStatus): Tone {
  return status === "success" ? "success" : status === "error" ? "error" : "ink";
}

export type CombinationLockOTPStatus = "idle" | "success" | "error";

export interface CombinationLockOTPProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  groups?: number[];
  status?: CombinationLockOTPStatus;
  successLabel?: ReactNode;
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  isDisabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function CombinationLockOTP({
  length = 6,
  value: valueProp,
  defaultValue = "",
  onChange,
  onComplete,
  groups,
  status = "idle",
  successLabel = "Verified",
  label,
  description,
  errorMessage,
  isDisabled = false,
  autoFocus,
  name,
  inputRef,
  className,
  id,
  "aria-label": ariaLabel,
  ...props
}: CombinationLockOTPProps) {
  const reduce = useReducedMotion() === true;
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const descId = `${autoId}-desc`;
  const errId = `${autoId}-error`;

  const [inner, setInner] = useState(() => sanitize(defaultValue, length));
  const value = valueProp !== undefined ? sanitize(valueProp, length) : inner;
  const [focused, setFocused] = useState(false);
  const [allSelected, setAllSelected] = useState(false);
  const chars = Array.from(value);
  const faces = Array.from({ length }, (_, i) => (chars[i] == null ? 0 : Number(chars[i]) + 1));
  const facesKey = faces.join(",");

  const [start] = useState(() => ({ faces, status }));
  const [landed, setLanded] = useState(start.status === "success");
  const [lock] = useState(() =>
    createLock(start.faces, toneOf(start.status), start.status === "success", () => setLanded(true)),
  );
  const open = status === "success" && landed;
  const [lockShown, setLockShown] = useState(open);
  const lockOpen = reduce ? lockShown : open;

  const ownInput = useRef<HTMLInputElement | null>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const padlockRef = useRef<SVGSVGElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const slotInnerRef = useRef<HTMLDivElement>(null);
  const prevStatus = useRef(status);

  const [refs] = useState(() => ({
    notch: [0, 1].map((i) => (el: HTMLElement | null) => {
      lock.notches[i] = el;
    }),
    shackle: (el: SVGGElement | null) => {
      lock.shackle = el;
      if (el) drawLift(lock);
    },
    hang: (el: SVGGElement | null) => {
      lock.hang = el;
    },
  }));

  const setInput = useCallback(
    (el: HTMLInputElement | null) => {
      ownInput.current = el;
      if (typeof inputRef === "function") inputRef(el);
      else if (inputRef) inputRef.current = el;
    },
    [inputRef],
  );

  useEffect(() => {
    const before = prevStatus.current;
    prevStatus.current = status;
    const next = facesKey.split(",").map(Number);
    if (before !== status && before !== "idle") relax(lock);
    if (status !== "success") setLanded(false);
    setFaces(lock, next, reduce);
    if (before === status) return;
    if (status === "success") succeed(lock, reduce);
    else if (status === "error") {
      fail(lock, reduce);
      const el = ownInput.current;
      if (el && document.activeElement === el) el.select();
    }
  }, [facesKey, status, reduce, lock]);

  useEffect(() => {
    setLift(lock, lockOpen, reduce);
  }, [lock, lockOpen, reduce]);

  useEffect(() => {
    const el = padlockRef.current;
    if (!reduce || !el) {
      setLockShown(open);
      if (el) el.style.opacity = "";
      return;
    }
    if (lockShown === open) {
      if (el.style.opacity === "" || el.style.opacity === "1") return;
      const back = animate(el, { opacity: 1 }, { duration: FADE_MS / 1000, ease: "linear" });
      return () => back.stop();
    }
    let live = true;
    const out = animate(el, { opacity: 0 }, { duration: FADE_MS / 2000, ease: "linear" });
    out.then(() => {
      if (live) setLockShown(open);
    });
    return () => {
      live = false;
      out.stop();
    };
  }, [reduce, open, lockShown]);

  useEffect(() => {
    const el = plateRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => {
      lock.visible = entry.isIntersecting;
      if (lock.visible) kick(lock);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      halt(lock);
    };
  }, [lock]);

  useEffect(() => {
    const outer = slotRef.current;
    const content = slotInnerRef.current;
    if (!outer || !content) return;
    let first = true;
    let run: ReturnType<typeof animate> | null = null;
    const ro = new ResizeObserver(() => {
      const h = content.offsetHeight;
      if (first) {
        first = false;
        outer.style.height = `${h}px`;
        return;
      }
      run?.stop();
      run = animate(outer, { height: h }, reduce ? { duration: 0.15, ease: "linear" } : SETTLE);
    });
    ro.observe(content);
    return () => {
      ro.disconnect();
      run?.stop();
    };
  }, [reduce]);

  function commit(next: string) {
    if (next === value) return;
    if (valueProp === undefined) setInner(next);
    onChange?.(next);
    if (next.length === length) onComplete?.(next);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    commit(sanitize(event.target.value, length));
  }

  function handleSelect(event: SyntheticEvent<HTMLInputElement>) {
    const el = event.currentTarget;
    const end = el.value.length;
    const whole = end > 0 && el.selectionStart === 0 && el.selectionEnd === end;
    setAllSelected(whole);
    if (!whole && (el.selectionStart !== end || el.selectionEnd !== end)) el.setSelectionRange(end, end);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const end = event.currentTarget.value.length;
      event.currentTarget.setSelectionRange(end, end);
      setAllSelected(false);
    }
  }

  const success = status === "success";
  const invalid = status === "error";
  const active = focused && !success ? Math.min(chars.length, length - 1) : -1;

  const breaks = new Set<number>();
  if (groups && groups.length > 1) {
    let at = 0;
    for (const g of groups.slice(0, -1)) {
      at += g;
      if (at > 0 && at < length) breaks.add(at - 1);
    }
  }

  const message =
    invalid && errorMessage != null ? "error" : open ? "success" : description != null ? "description" : null;
  const describedBy = message === "error" ? errId : description != null ? descId : undefined;
  const enter = reduce ? { opacity: 0 } : { opacity: 0, y: 6 };
  const settle = reduce ? { duration: 0.15 } : SETTLE;
  const leave = { opacity: 0, transition: { duration: 0.12 } };
  const startTone = toneOf(start.status);

  return (
    <div {...props} className={cn("inline-flex flex-col", isDisabled && "opacity-50", className)}>
      <style href="miyuki-combination-lock-otp" precedence="miyuki">
        {keyframes}
      </style>
      {label != null && (
        <label htmlFor={inputId} className="mb-1.5 w-fit text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      <div className="relative w-fit">
        <input
          ref={setInput}
          id={inputId}
          name={name}
          type="text"
          value={value}
          onChange={handleChange}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setAllSelected(false);
          }}
          readOnly={success}
          disabled={isDisabled}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className="absolute inset-0 z-10 size-full cursor-text appearance-none border-0 bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none read-only:cursor-default disabled:cursor-not-allowed"
        />
        <div
          ref={plateRef}
          aria-hidden="true"
          className="flex items-center gap-1 rounded-xl bg-muted px-2 py-2.5 ring-1 ring-border ring-inset [--miyuki-combination-lock-otp-shade:color-mix(in_oklab,color-mix(in_oklab,var(--card)_79%,var(--foreground))_66%,transparent)] dark:[--miyuki-combination-lock-otp-shade:color-mix(in_oklab,var(--background)_82%,transparent)]"
        >
          <svg
            ref={padlockRef}
            viewBox="0 0 24 24"
            width={32}
            height={32}
            fill="none"
            className="mr-1.5 -ml-1 shrink-0 overflow-visible text-foreground"
          >
            <g ref={refs.hang}>
              <g ref={refs.shackle} transform={start.status === "success" ? liftTransform(1) : undefined}>
                <path d="M8 17V7.75a4 4 0 0 1 8 0V13" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" />
              </g>
              <rect x={5} y={10.5} width={14} height={10} rx={2.5} fill="currentColor" />
              <MorphPath
                d={lockOpen ? CHECK : KEYHOLE}
                className="stroke-card"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
          <Notch ref={refs.notch[0]} side="start" focused={focused} lit={start.status === "success"} />
          {Array.from({ length }, (_, i) => {
            const ch = chars[i];
            const isActive = i === active;
            return (
              <Fragment key={i}>
                <span
                  className={cn(
                    "relative h-[52px] w-[34px] shrink-0 rounded-md shadow-xs transition-[box-shadow,background-color] duration-150 ease-settle",
                    allSelected && ch != null && !invalid && !success ? "bg-brand-soft" : "bg-card",
                    isActive && "ring-2 ring-ring",
                  )}
                >
                  <span
                    ref={clipRef(lock, i)}
                    className="absolute inset-0 overflow-hidden rounded-[inherit] [perspective:220px]"
                  >
                    <span
                      ref={drumRef(lock, i)}
                      data-tone={startTone}
                      style={{ transform: drumTransform((start.faces[i] ?? 0) * STEP) }}
                      className="absolute inset-0 text-xl font-semibold text-foreground tabular-nums transition-colors duration-200 [transform-style:preserve-3d] data-[tone=error]:text-destructive data-[tone=success]:text-success-strong"
                    >
                      {FACE_TRANSFORMS.map((transform, k) => (
                        <span
                          key={k}
                          style={{ transform }}
                          className="absolute inset-x-0 top-[11px] flex h-[30px] items-center justify-center [backface-visibility:hidden]"
                        >
                          {k === 0 ? <span className="size-1 rounded-full bg-muted-foreground" /> : k - 1}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-1/3 rounded-t-[inherit] bg-linear-to-b from-(--miyuki-combination-lock-otp-shade) to-transparent" />
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 rounded-b-[inherit] bg-linear-to-t from-(--miyuki-combination-lock-otp-shade) to-transparent" />
                  {isActive && ch == null && (
                    <span className="absolute top-[calc(100%+3px)] left-1/2 h-0.5 w-3.5 -translate-x-1/2 rounded-full bg-brand animate-[miyuki-combination-lock-otp-blink_1.1s_linear_infinite] motion-reduce:animate-none" />
                  )}
                </span>
                {breaks.has(i) && <Screw seed={i} />}
              </Fragment>
            );
          })}
          <Notch ref={refs.notch[1]} side="end" focused={focused} lit={start.status === "success"} />
        </div>
      </div>
      <div ref={slotRef} className="w-0 min-w-full overflow-hidden">
        <div ref={slotInnerRef} className="grid">
          <AnimatePresence initial={false}>
            {message === "error" && (
              <motion.p
                key="error"
                id={errId}
                initial={enter}
                animate={{ opacity: 1, y: 0 }}
                exit={leave}
                transition={settle}
                className="flex items-start gap-1.5 pt-2 text-start text-[13px] leading-5 text-destructive [grid-area:1/1]"
              >
                <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
                <span className="text-balance">{errorMessage}</span>
              </motion.p>
            )}
            {message === "success" && (
              <motion.p
                key="success"
                aria-hidden="true"
                initial={enter}
                animate={{ opacity: 1, y: 0 }}
                exit={leave}
                transition={reduce ? settle : { ...SETTLE, delay: 0.12 }}
                className="pt-2 text-center text-sm font-medium text-success-strong [grid-area:1/1]"
              >
                {successLabel}
              </motion.p>
            )}
            {message === "description" && (
              <motion.p
                key="description"
                id={descId}
                initial={enter}
                animate={{ opacity: 1, y: 0 }}
                exit={leave}
                transition={settle}
                className="pt-2 text-start text-[13px] leading-5 text-muted-foreground [grid-area:1/1]"
              >
                {description}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {open ? successLabel : null}
      </div>
    </div>
  );
}

function Notch({
  side,
  focused,
  lit,
  ref,
}: {
  side: "start" | "end";
  focused: boolean;
  lit: boolean;
  ref: (el: HTMLElement | null) => void;
}) {
  const [first] = useState(lit);
  return (
    <span
      ref={ref}
      data-lit={first || undefined}
      className={cn(
        "h-2 w-[5px] shrink-0 transition-colors duration-200 data-[lit]:bg-success",
        side === "start" ? "[clip-path:polygon(0_0,100%_50%,0_100%)]" : "[clip-path:polygon(100%_0,0_50%,100%_100%)]",
        focused ? "bg-brand" : "bg-border-strong",
      )}
    />
  );
}

function Screw({ seed }: { seed: number }) {
  const angle = Math.round(createRng(`screw-${seed}`).range(-70, 70));
  return (
    <span className="relative -mx-0.5 size-1.5 shrink-0 rounded-full bg-border-strong">
      <span
        style={{ transform: `translateY(-50%) rotate(${angle}deg)` }}
        className="absolute inset-x-px top-1/2 h-px rounded-full bg-muted-foreground/60 dark:bg-background"
      />
    </span>
  );
}

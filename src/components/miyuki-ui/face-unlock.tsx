"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type CSSProperties, type HTMLAttributes, type Ref, useEffect, useId, useRef, useState } from "react";
import { MorphPath } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export type FaceUnlockState = "idle" | "scanning" | "success" | "failure";

export interface FaceUnlockProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  state?: FaceUnlockState;
  size?: number;
  label?: string | Partial<Record<FaceUnlockState, string>>;
  onSettled?: (state: "success" | "failure") => void;
  ref?: Ref<HTMLDivElement>;
}

const WORDS: Record<FaceUnlockState, string> = {
  idle: "Look at the screen",
  scanning: "Scanning",
  success: "Unlocked",
  failure: "Not recognised",
};

const C = 24;
const RING = 18;
const n = (v: number) => Number(v.toFixed(2));
const spin = ([x, y]: [number, number], q: number): [number, number] => {
  let px = x;
  let py = y;
  for (let i = 0; i < q; i++) [px, py] = [C - (py - C), C + (px - C)];
  return [n(px), n(py)];
};
const line = (a: [number, number], b: [number, number]): [number, number][] => [
  [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3],
  [a[0] + ((b[0] - a[0]) * 2) / 3, a[1] + ((b[1] - a[1]) * 2) / 3],
  b,
];
const draw = (start: [number, number], segments: [number, number][][], q: number) =>
  `M${spin(start, q).join(" ")}${segments.map((s) => `C${s.flatMap((p) => spin(p, q)).join(" ")}`).join("")}`;

const K90 = 0.5523 * 6;
const BRACKETS = [0, 1, 2, 3].map((q) =>
  draw(
    [6, 16],
    [
      line([6, 16], [6, 12]),
      [
        [6, 12 - K90],
        [12 - K90, 6],
        [12, 6],
      ],
      line([12, 6], [16, 6]),
    ],
    q,
  ),
);

const RINGS = [0, 1, 2, 3].map((q) => {
  const at = (deg: number): [number, number] => [
    C + RING * Math.cos((deg * Math.PI) / 180),
    C + RING * Math.sin((deg * Math.PI) / 180),
  ];
  const k = (4 / 3) * Math.tan(Math.PI / 24) * RING;
  const segments = [0, 1, 2].map((s) => {
    const a0 = 180 + s * 30;
    const a1 = a0 + 30;
    const [x0, y0] = at(a0);
    const [x1, y1] = at(a1);
    const r0 = (a0 * Math.PI) / 180;
    const r1 = (a1 * Math.PI) / 180;
    return [
      [x0 - k * Math.sin(r0), y0 + k * Math.cos(r0)],
      [x1 + k * Math.sin(r1), y1 - k * Math.cos(r1)],
      [x1, y1],
    ] as [number, number][];
  });
  return draw(at(180), segments, q);
});

const OUTWARD = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const EYES = ["M18 18L18 21.5", "M30 18L30 21.5"];
const EYES_GONE = ["M19 27L19 27", "M29 22L29 22"];
const NOSE = "M24 19.5L24 26";
const SHORT = "M16.5 24.5L21.5 29.5";
const SMILE = "M18 30.5Q24 35 30 30.5";
const FLAT = "M18.5 32Q24 32 29.5 32";
const LONG = "M21.5 29.5Q26.75 24.25 32 19";

const CLOSE = { stiffness: 210, damping: 24 };

const keyframes = `
@keyframes miyuki-face-unlock-breathe { 0%, 100% { transform: translate(0px, 0px); } 50% { transform: translate(var(--miyuki-face-unlock-out)); } }
@keyframes miyuki-face-unlock-scan { 0% { transform: translate(0px, 13px); } 100% { transform: translate(0px, 35px); } }
@keyframes miyuki-face-unlock-blink { 0%, 44%, 53%, 100% { transform: scale(1, 1); } 48.5% { transform: scale(1, 0.1); } }
@keyframes miyuki-face-unlock-shake {
  0% { transform: translateX(0px); }
  11% { transform: translateX(-6px); }
  27% { transform: translateX(5px); }
  43% { transform: translateX(-3.6px); }
  59% { transform: translateX(2.4px); }
  75% { transform: translateX(-1.2px); }
  89% { transform: translateX(0.5px); }
  100% { transform: translateX(0px); }
}
`;

export function FaceUnlock({
  state = "idle",
  size = 64,
  label,
  onSettled,
  className,
  style,
  ref,
  ...props
}: FaceUnlockProps) {
  const reduce = useReducedMotion() === true;
  const [flush, setFlush] = useState(false);
  const settled = useRef(onSettled);
  const id = `miyuki-face-unlock-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    settled.current = onSettled;
  });

  useEffect(() => {
    if (state !== "success" && state !== "failure") {
      setFlush(false);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (state === "failure") {
      setFlush(true);
      timers.push(setTimeout(() => setFlush(false), reduce ? 400 : 700));
    }
    const wait = reduce ? 160 : state === "success" ? 1050 : 1000;
    timers.push(setTimeout(() => settled.current?.(state), wait));
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [state, reduce]);

  const done = state === "success";
  const scanning = state === "scanning";
  const words = typeof label === "string" ? label : (label?.[state] ?? WORDS[state]);

  return (
    <div ref={ref} {...props} className={cn("inline-flex flex-col items-center gap-3", className)} style={style}>
      <style href="miyuki-face-unlock" precedence="miyuki">
        {keyframes}
      </style>
      <div
        className={cn(
          "transition-colors duration-300 ease-settle",
          done ? "text-brand delay-700" : flush ? "text-destructive duration-150" : "text-foreground",
          state === "failure" && "motion-safe:animate-[miyuki-face-unlock-shake_560ms_ease-out]",
          "motion-reduce:transition-none",
        )}
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-full overflow-visible"
        >
          <circle
            cx={C}
            cy={C}
            r={16}
            stroke="none"
            className={cn(
              "fill-brand/10 transition-opacity duration-300 ease-settle motion-reduce:transition-none",
              done ? "opacity-100 delay-500" : "opacity-0",
            )}
          />
          <g
            className={cn(
              "transition-opacity duration-300 ease-settle motion-reduce:transition-none",
              done ? "opacity-100 delay-700" : flush ? "opacity-100 duration-150" : "opacity-70",
            )}
          >
            <g
              className={cn(
                "origin-[24px_24px] transition-transform duration-500 ease-settle motion-reduce:transition-none",
                done ? "rotate-90" : "rotate-0",
              )}
            >
              {BRACKETS.map((bracket, q) => (
                <g
                  key={bracket}
                  className={cn(
                    scanning &&
                      "motion-safe:animate-[miyuki-face-unlock-breathe_1.6s_cubic-bezier(0.45,0.05,0.25,1)_infinite]",
                  )}
                  style={
                    {
                      "--miyuki-face-unlock-out": `${OUTWARD[q][0] * 1.5}px, ${OUTWARD[q][1] * 1.5}px`,
                    } as CSSProperties
                  }
                >
                  <MorphPath d={done ? RINGS[q] : bracket} transition={CLOSE} />
                </g>
              ))}
            </g>
            {EYES.map((eye, i) => (
              <g
                key={eye}
                className={cn(
                  "origin-center [transform-box:fill-box]",
                  scanning && "motion-safe:animate-[miyuki-face-unlock-blink_3.2s_linear_infinite]",
                )}
              >
                <MorphPath
                  d={done ? EYES_GONE[i] : eye}
                  className={cn("transition-opacity duration-200", done ? "opacity-0 delay-300" : "opacity-100")}
                />
              </g>
            ))}
            <MorphPath d={done ? SHORT : NOSE} />
            <MorphPath d={done ? LONG : state === "failure" ? FLAT : SMILE} />
          </g>
          <circle
            cx={C}
            cy={C}
            r={RING}
            pathLength={1}
            strokeDasharray="1 1"
            strokeLinecap="butt"
            transform={`rotate(-90 ${C} ${C})`}
            className={cn(
              "stroke-brand transition-[stroke-dashoffset,opacity] ease-settle motion-reduce:transition-none",
              done
                ? "opacity-100 [stroke-dashoffset:0] delay-300 duration-500"
                : "opacity-0 [stroke-dashoffset:1] duration-200",
            )}
            strokeWidth={2.4}
          />
          <g className={cn("transition-opacity duration-200", scanning ? "opacity-100" : "opacity-0")}>
            <g className="motion-safe:animate-[miyuki-face-unlock-scan_0.8s_cubic-bezier(0.45,0.05,0.25,1)_infinite_alternate] motion-reduce:translate-y-[24px]">
              <rect x={11} y={-4} width={26} height={8} stroke="none" fill={`url(#${id})`} />
              <path d="M12 0H36" className="stroke-brand" strokeWidth={1.5} />
            </g>
          </g>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--brand)" stopOpacity="0" />
              <stop offset="0.5" stopColor="var(--brand)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <div role="status" className="relative flex h-5 min-w-40 justify-center overflow-visible text-sm">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={words}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 14 }}
            animate={{
              opacity: 1,
              x: 0,
              transition: reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 34, delay: 0.06 },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.1 } }
                : { opacity: 0, x: -14, transition: { duration: 0.12, ease: "easeIn" } }
            }
            className={cn(
              "whitespace-nowrap",
              state === "failure"
                ? "text-destructive"
                : state === "success"
                  ? "text-brand-strong"
                  : "text-muted-foreground",
            )}
          >
            {words}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

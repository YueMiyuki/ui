"use client";

import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

export interface PhysicsLoaderProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  size?: number;
  label?: string;
  ref?: Ref<HTMLSpanElement>;
}

const SETTLE = "cubic-bezier(0.22, 1, 0.36, 1)";
const BREATHE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
const SWAY = "cubic-bezier(0.37, 0, 0.63, 1)";
const RISE = "cubic-bezier(0.33, 0.67, 0.67, 1)";
const FALL = "cubic-bezier(0.33, 0, 0.67, 0.33)";
const PULL = "cubic-bezier(0.45, 0, 0.8, 0.6)";
const STAND = "cubic-bezier(0.3, 1.25, 0.5, 1)";
const RAD = Math.PI / 180;
const n = (v: number) => Number(v.toFixed(3));
const pc = (v: number) => Number(v.toFixed(2));

type Stop = [pct: number, declaration: string, timing?: string];

const frames = (name: string, stops: Stop[]) =>
  `@keyframes miyuki-physics-loaders-${name} { ${stops
    .map(([p, d, t]) => `${pc(p)}% { ${d}${t ? `; animation-timing-function: ${t}` : ""}; }`)
    .join(" ")} }`;

const DROP_BIG = 4.6;
const DROP_SMALL = 2.7;
const NECK_REF = 6.4;
const NECK = "M1 -3.4L2.6 -3.79Q4.3 -2.05 5.4 -2.51L6.4 -2.2V2.2L5.4 2.51Q4.3 2.05 2.6 3.79L1 3.4Z";

const DROPS: [pct: number, turn: number, reach: number, neck: number, timing: string][] = [
  [0, -38, 10.4, 0, BREATHE],
  [27, -2, 7.3, 0, SETTLE],
  [34, 0, 6.4, 1, BREATHE],
  [46, 0, 6.15, 1.04, BREATHE],
  [57, 0, 6.4, 1, PULL],
  [69, -3, 9, 0.36, "linear"],
  [73, -5, 9.7, 0, SETTLE],
  [80, -11, 10.9, 0, BREATHE],
  [100, -38, 10.4, 0, BREATHE],
];

const dropsFrames = [
  frames(
    "drops-turn",
    DROPS.map(([p, turn, , , t]) => [p, `transform: rotate(${turn}deg)`, t]),
  ),
  frames(
    "drops-reach",
    DROPS.map(([p, , reach, , t]) => [p, `transform: translate(${reach}px, 0px)`, t]),
  ),
  frames(
    "drops-neck",
    DROPS.map(([p, , reach, neck, t]) => [p, `transform: scale(${n(reach / NECK_REF)}, ${neck})`, t]),
  ),
].join("\n");

const TILES = 6;
const TILE_W = 1.7;
const TILE_H = 8;
const TILE_GAP = 3.2;
const TILE_X = 2.4;
const FLOOR = 16;
const STOP_X = 21.35;
const STOP_H = 5;
const DOMINO_CYCLE = 2.4;
const DOMINO_REST = 0.42;
const DOMINO_STAGGER = 0.08;
const DOMINO_RISE = 0.34;
const DOMINO_STILL = 0.58;

type Pt = [number, number];

function corners(px: number, a: number): Pt[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (
    [
      [-TILE_W, 0],
      [0, 0],
      [0, TILE_H],
      [-TILE_W, TILE_H],
    ] as Pt[]
  ).map(([x, y]) => [px + x * c + y * s, -x * s + y * c]);
}

function overlaps(a: Pt[], b: Pt[]) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const nx = y2 - y1;
      const ny = x1 - x2;
      let amin = Infinity;
      let amax = -Infinity;
      let bmin = Infinity;
      let bmax = -Infinity;
      for (const [x, y] of a) {
        const d = x * nx + y * ny;
        amin = Math.min(amin, d);
        amax = Math.max(amax, d);
      }
      for (const [x, y] of b) {
        const d = x * nx + y * ny;
        bmin = Math.min(bmin, d);
        bmax = Math.max(bmax, d);
      }
      if (amax <= bmin || bmax <= amin) return false;
    }
  }
  return true;
}

function lean(px: number, other: Pt[]) {
  let lo = 0;
  let hi = Math.PI / 2;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (overlaps(corners(px, mid), other)) hi = mid;
    else lo = mid;
  }
  return lo;
}

function simplify(points: Pt[], tolerance: number): Pt[] {
  if (points.length < 3) return points;
  const [x0, y0] = points[0];
  const [x1, y1] = points[points.length - 1];
  let worst = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const line = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    const off = Math.abs(y - line);
    if (off > worst) {
      worst = off;
      at = i;
    }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

const DOMINO = (() => {
  const table: number[] = [];
  for (let d = 0; d <= 90; d += 0.5) table.push(lean(0, corners(TILE_GAP, d * RAD)));
  const rest = (b: number) => {
    const x = b / RAD / 0.5;
    const i = Math.max(0, Math.min(table.length - 2, Math.floor(x)));
    const t = x - i;
    return table[i] * (1 - t) + table[i + 1] * t;
  };
  const stopPivot = TILE_X + (TILES - 1) * TILE_GAP + TILE_W;
  const stop = lean(stopPivot, [
    [STOP_X, 0],
    [STOP_X + 1, 0],
    [STOP_X + 1, STOP_H],
    [STOP_X, STOP_H],
  ]);
  const dt = 1 / 600;
  const angle = new Array(TILES).fill(0);
  const spin = new Array(TILES).fill(0);
  const moving = new Array(TILES).fill(false);
  moving[0] = true;
  spin[0] = 1.6;
  const tracks: Pt[][] = Array.from({ length: TILES }, () => [[0, 0]]);
  const still: number[] = new Array(TILES).fill(0);
  let t = 0;
  let calm = 0;
  while (t < 1.4 && calm < 0.03) {
    for (let i = 0; i < TILES; i++) {
      if (!moving[i]) continue;
      spin[i] += 55 * Math.sin(Math.max(angle[i], 0.02)) * dt;
      angle[i] += spin[i] * dt;
    }
    for (let i = TILES - 1; i >= 0; i--) {
      const limit = i === TILES - 1 ? stop : rest(angle[i + 1]);
      if (angle[i] > limit) {
        const before = angle[i] - spin[i] * dt;
        angle[i] = limit;
        spin[i] = Math.max(0, (limit - before) / dt);
      }
      if (i < TILES - 1 && !moving[i + 1] && angle[i] >= rest(0) - 1e-4) {
        moving[i + 1] = true;
        spin[i + 1] = spin[i] * 0.75 + 0.5;
      }
    }
    t += dt;
    for (let i = 0; i < TILES; i++) tracks[i].push([t, angle[i] / RAD]);
    if (Math.abs(t - DOMINO_STILL) < dt / 2) for (let i = 0; i < TILES; i++) still[i] = n(angle[i] / RAD);
    calm = moving[TILES - 1] && spin.every((s) => s < 0.05) ? calm + dt : 0;
  }
  const fall = t;
  const keyframes = tracks.map((track, i) => {
    const toPct = (s: number) => (s / DOMINO_CYCLE) * 100;
    const points = simplify(track, 0.35);
    const final = track[track.length - 1][1];
    const up = fall + DOMINO_REST + i * DOMINO_STAGGER;
    const stops: Stop[] = points.map(([s, a]) => [toPct(s), `transform: rotate(${pc(a)}deg)`]);
    stops.push([toPct(up), `transform: rotate(${pc(final)}deg)`, STAND]);
    stops.push([toPct(up + DOMINO_RISE), "transform: rotate(0deg)"]);
    stops.push([100, "transform: rotate(0deg)"]);
    return frames(`domino-${i}`, stops);
  });
  return { keyframes: keyframes.join("\n"), still };
})();

const JELLY: [pct: number, lift: number, sx: number, sy: number, shade: number, fade: number, timing: string][] = [
  [0, -6.5, 1, 1, 0.55, 0.12, FALL],
  [20, -0.4, 0.9, 1.1, 0.95, 0.28, "linear"],
  [22, 0, 1.06, 0.92, 1.05, 0.32, SETTLE],
  [26, 0, 1.28, 0.7, 1.2, 0.34, SWAY],
  [34, 0, 0.86, 1.16, 0.92, 0.3, SWAY],
  [42, 0, 1.1, 0.9, 1.06, 0.32, SWAY],
  [49, 0, 0.96, 1.04, 0.98, 0.3, SWAY],
  [56, 0, 1.02, 0.98, 1.01, 0.3, SWAY],
  [62, 0, 1, 1, 1, 0.3, SWAY],
  [68, 0, 1.14, 0.84, 1.1, 0.32, SETTLE],
  [73, 0, 0.88, 1.13, 0.94, 0.28, RISE],
  [86, -4.6, 0.97, 1.03, 0.7, 0.18, RISE],
  [100, -6.5, 1, 1, 0.55, 0.12, FALL],
];

const jellyFrames = [
  frames(
    "jelly-hop",
    JELLY.map(([p, lift, , , , , t]) => [p, `transform: translate(0px, ${lift}px)`, t]),
  ),
  frames(
    "jelly-squash",
    JELLY.map(([p, , sx, sy, , , t]) => [p, `transform: scale(${sx}, ${sy})`, t]),
  ),
  frames(
    "jelly-shade",
    JELLY.map(([p, , , , shade, fade, t]) => [p, `transform: scale(${shade}, 1); opacity: ${fade}`, t]),
  ),
].join("\n");

const polar = (cx: number, cy: number, r: number, deg: number) =>
  `${n(cx + r * Math.cos(deg * RAD))} ${n(cy + r * Math.sin(deg * RAD))}`;

const slit = (cx: number, cy: number, r: number, from: number, to: number, half: number) =>
  "M" +
  polar(cx, cy, r + half, from) +
  "A" +
  (r + half) +
  " " +
  (r + half) +
  " 0 0 1 " +
  polar(cx, cy, r + half, to) +
  "A" +
  half +
  " " +
  half +
  " 0 0 1 " +
  polar(cx, cy, r - half, to) +
  "A" +
  (r - half) +
  " " +
  (r - half) +
  " 0 0 0 " +
  polar(cx, cy, r - half, from) +
  "A" +
  half +
  " " +
  half +
  " 0 0 1 " +
  polar(cx, cy, r + half, from) +
  "Z";

const JELLY_BODY =
  "M10.2 9.5H13.8A3.2 3.2 0 0 1 17 12.7V14.8A3.2 3.2 0 0 1 13.8 18H10.2A3.2 3.2 0 0 1 7 14.8V12.7A3.2 3.2 0 0 1 10.2 9.5Z";
const JELLY_GLOSS = slit(10.2, 12.7, 1.85, 200, 252, 0.5);
const BODY = { fill: "color-mix(in oklab, currentColor 88%, black)" };
const GLOSS = { fill: "color-mix(in oklab, currentColor 15%, white)" };

const COIN_LAUNCH = 16;
const COIN_PEAK = 51;
const COIN_LAND = 86;
const COIN_TURNS = 2;
const COIN_STEPS = 32;

const coinFrames = (() => {
  const flight = COIN_LAND - COIN_LAUNCH;
  const flip: Stop[] = [[0, "transform: scale(1, 1)"]];
  const faceA: Stop[] = [[0, "opacity: 1"]];
  const faceB: Stop[] = [[0, "opacity: 0"]];
  for (let k = 0; k <= COIN_STEPS; k++) {
    const phase = (k / COIN_STEPS) * COIN_TURNS * 2 * Math.PI;
    flip.push([COIN_LAUNCH + (flight * k) / COIN_STEPS, `transform: scale(1, ${n(Math.cos(phase))})`]);
  }
  for (let h = 0; h < COIN_TURNS * 2; h++) {
    const at = COIN_LAUNCH + (flight * (h + 0.5)) / (COIN_TURNS * 2);
    const front = h % 2 === 1;
    faceA.push([at - 0.01, `opacity: ${front ? 0 : 1}`], [at, `opacity: ${front ? 1 : 0}`]);
    faceB.push([at - 0.01, `opacity: ${front ? 1 : 0}`], [at, `opacity: ${front ? 0 : 1}`]);
  }
  flip.push([100, "transform: scale(1, 1)"]);
  faceA.push([100, "opacity: 1"]);
  faceB.push([100, "opacity: 0"]);
  const toss: Stop[] = [
    [0, "transform: translate(0px, 0px)"],
    [COIN_LAUNCH, "transform: translate(0px, 0px)", RISE],
    [COIN_PEAK, "transform: translate(0px, -7.5px)", FALL],
    [COIN_LAND, "transform: translate(0px, 0px)", SETTLE],
    [COIN_LAND + 4, "transform: translate(0px, -0.7px)", SWAY],
    [COIN_LAND + 8, "transform: translate(0px, 0px)"],
    [100, "transform: translate(0px, 0px)"],
  ];
  const shade: Stop[] = [
    [0, "transform: scale(1, 1); opacity: 0.28"],
    [COIN_LAUNCH, "transform: scale(1, 1); opacity: 0.28", RISE],
    [COIN_PEAK, "transform: scale(0.55, 1); opacity: 0.12", FALL],
    [COIN_LAND, "transform: scale(1, 1); opacity: 0.28"],
    [100, "transform: scale(1, 1); opacity: 0.28"],
  ];
  return [
    frames("coin-flip", flip),
    frames("coin-front", faceA),
    frames("coin-back", faceB),
    frames("coin-toss", toss),
    frames("coin-shade", shade),
  ].join("\n");
})();

const COIN_R = 4.6;
const COIN_Y = 14.4;
const COIN_GLOSS = slit(12, COIN_Y, 3.2, 196, 258, 0.45);

const PEBBLE = [
  { radius: "62% 38% 42% 58% / 56% 48% 52% 44%", turn: "rotate(-10deg) scale(1)" },
  { radius: "72% 16% 62% 38% / 62% 20% 80% 38%", turn: "rotate(12deg) scale(0.96)" },
  { radius: "46% 54% 30% 38% / 70% 76% 30% 24%", turn: "rotate(-4deg) scale(1.02)" },
];

const pebbleFrames = frames("pebble", [
  ...PEBBLE.map(
    ({ radius, turn }, i): Stop => [(i * 100) / 3, `border-radius: ${radius}; transform: ${turn}`, BREATHE],
  ),
  [100, `border-radius: ${PEBBLE[0].radius}; transform: ${PEBBLE[0].turn}`],
]);

const PLUCK: [pct: number, bow: number, timing: string][] = [
  [0, 0, BREATHE],
  [12, 1, "linear"],
  [15, 1, SWAY],
  [19.5, -0.78, SWAY],
  [24.5, 0.6, SWAY],
  [29.5, -0.46, SWAY],
  [34.5, 0.34, SWAY],
  [39.5, -0.24, SWAY],
  [44.5, 0.16, SWAY],
  [49.5, -0.1, SWAY],
  [54.5, 0.06, SWAY],
  [59.5, -0.03, SWAY],
  [64, 0, "linear"],
  [100, 0, "linear"],
];

const STRING_FROM = 4;
const STRING_TO = 20;
const STRING_BOW = 2.6;
const STRING_PARTS = 10;
const STRING_STILL = 0.6;

const stringPart = (i: number, bow: number) => {
  const length = STRING_TO - STRING_FROM;
  const u = (i + 0.5) / STRING_PARTS;
  const drop = STRING_BOW * bow * Math.sin(Math.PI * u);
  const tilt = Math.atan(((STRING_BOW * bow * Math.PI) / length) * Math.cos(Math.PI * u)) / RAD;
  return `translate(0px, ${n(drop)}px) rotate(${n(tilt)}deg)`;
};

const stringFrames = Array.from({ length: STRING_PARTS }, (_, i) =>
  frames(
    `string-${i}`,
    PLUCK.map(([p, bow, t]) => [p, `transform: ${stringPart(i, bow)}`, t]),
  ),
).join("\n");

const keyframes = [
  "@keyframes miyuki-physics-loaders-breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }",
  dropsFrames,
  DOMINO.keyframes,
  jellyFrames,
  coinFrames,
  pebbleFrames,
  stringFrames,
].join("\n");

function Frame({
  size = 24,
  label = "Loading",
  className,
  style,
  children,
  ...props
}: PhysicsLoaderProps & { children: ReactNode }) {
  return (
    <span
      role="status"
      {...props}
      className={cn(
        "relative inline-flex shrink-0 text-brand",
        "motion-reduce:animate-[miyuki-physics-loaders-breathe_1.8s_cubic-bezier(0.45,0.05,0.25,1)_infinite]",
        className,
      )}
      style={{ width: size, height: size, ...style }}
    >
      <style href="miyuki-physics-loaders" precedence="miyuki">
        {keyframes}
      </style>
      {children}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible"
    >
      {children}
    </svg>
  );
}

const MOVE = "motion-safe:[animation:var(--miyuki-physics-loaders-run)]";
const STILL = "motion-reduce:[transform:var(--miyuki-physics-loaders-still)]";
const FADE = "motion-reduce:opacity-(--miyuki-physics-loaders-fade)";
const PIVOT = "origin-[0_0] [transform-box:view-box]";

const run = (animation: string, still?: string, extra?: Record<string, string | number>) =>
  ({
    "--miyuki-physics-loaders-run": animation,
    ...(still ? { "--miyuki-physics-loaders-still": still } : {}),
    ...extra,
  }) as CSSProperties;

const DROPS_LOOP = "2.4s linear -0.55s infinite";

export function DropsLoader(props: PhysicsLoaderProps) {
  return (
    <Frame {...props}>
      <Glyph>
        <g transform="translate(9.4 12.4)">
          <circle r={DROP_BIG} />
          <g
            className={cn(PIVOT, MOVE, STILL)}
            style={run(`miyuki-physics-loaders-drops-turn ${DROPS_LOOP}`, "rotate(0deg)")}
          >
            <path
              d={NECK}
              className={cn(PIVOT, MOVE, STILL)}
              style={run(`miyuki-physics-loaders-drops-neck ${DROPS_LOOP}`, "scale(1.02, 0.92)")}
            />
            <g
              className={cn(PIVOT, MOVE, STILL)}
              style={run(`miyuki-physics-loaders-drops-reach ${DROPS_LOOP}`, "translate(6.55px, 0px)")}
            >
              <circle r={DROP_SMALL} />
            </g>
          </g>
        </g>
      </Glyph>
    </Frame>
  );
}

export function DominoLoader(props: PhysicsLoaderProps) {
  return (
    <Frame {...props}>
      <Glyph>
        <path
          d={`M1.6 ${FLOOR + 0.6}H${STOP_X + 0.62}V${FLOOR - STOP_H + 0.6}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.35}
        />
        {DOMINO.still.map((still, i) => {
          const x = TILE_X + i * TILE_GAP;
          return (
            <rect
              key={x}
              x={x}
              y={FLOOR - TILE_H}
              width={TILE_W}
              height={TILE_H}
              rx={0.6}
              className={cn(MOVE, STILL)}
              style={{
                ...run(
                  `miyuki-physics-loaders-domino-${i} ${DOMINO_CYCLE}s linear -0.32s infinite`,
                  `rotate(${still}deg)`,
                ),
                transformOrigin: `${n(x + TILE_W)}px ${FLOOR}px`,
              }}
            />
          );
        })}
      </Glyph>
    </Frame>
  );
}

const JELLY_LOOP = "2s linear -0.25s infinite";

export function JellyLoader(props: PhysicsLoaderProps) {
  return (
    <Frame {...props}>
      <Glyph>
        <ellipse
          cx={12}
          cy={19.1}
          rx={5.6}
          ry={0.8}
          className={cn(MOVE, STILL, FADE, "origin-[12px_19.1px]")}
          style={run(`miyuki-physics-loaders-jelly-shade ${JELLY_LOOP}`, "scale(1, 1)", {
            "--miyuki-physics-loaders-fade": 0.3,
          })}
        />
        <g
          className={cn(MOVE, STILL)}
          style={run(`miyuki-physics-loaders-jelly-hop ${JELLY_LOOP}`, "translate(0px, 0px)")}
        >
          <g
            className={cn(MOVE, STILL, "origin-[12px_18px]")}
            style={run(`miyuki-physics-loaders-jelly-squash ${JELLY_LOOP}`, "scale(1, 1)")}
          >
            <path d={JELLY_BODY} style={BODY} />
            <path d={JELLY_GLOSS} style={GLOSS} />
          </g>
        </g>
      </Glyph>
    </Frame>
  );
}

const COIN_LOOP = "2s linear -1.75s infinite";

export function CoinLoader(props: PhysicsLoaderProps) {
  const origin = "origin-[12px_14.4px]";
  return (
    <Frame {...props}>
      <Glyph>
        <ellipse
          cx={12}
          cy={20.9}
          rx={4.2}
          ry={0.75}
          className={cn(MOVE, STILL, FADE, "origin-[12px_20.9px]")}
          style={run(`miyuki-physics-loaders-coin-shade ${COIN_LOOP}`, "scale(1, 1)", {
            "--miyuki-physics-loaders-fade": 0.28,
          })}
        />
        <g
          className={cn(MOVE, STILL)}
          style={run(`miyuki-physics-loaders-coin-toss ${COIN_LOOP}`, "translate(0px, 0px)")}
        >
          <rect x={12 - COIN_R} y={COIN_Y - 0.75} width={COIN_R * 2} height={1.5} rx={0.75} style={BODY} />
          <g
            className={cn(MOVE, STILL, origin)}
            style={run(`miyuki-physics-loaders-coin-flip ${COIN_LOOP}`, "scale(1, 1)")}
          >
            <g
              className={cn(MOVE, "motion-reduce:opacity-100")}
              style={run(`miyuki-physics-loaders-coin-front ${COIN_LOOP}`)}
            >
              <circle cx={12} cy={COIN_Y} r={COIN_R} style={BODY} />
              <path d={COIN_GLOSS} style={GLOSS} />
            </g>
            <circle
              cx={12}
              cy={COIN_Y}
              r={COIN_R}
              className={cn(MOVE, "motion-reduce:opacity-0")}
              style={{ ...BODY, ...run(`miyuki-physics-loaders-coin-back ${COIN_LOOP}`) }}
            />
          </g>
        </g>
      </Glyph>
    </Frame>
  );
}

export function PebbleLoader(props: PhysicsLoaderProps) {
  const size = props.size ?? 24;
  return (
    <Frame {...props}>
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1/4 left-[18.75%] h-1/2 w-[62.5%] border-current",
          MOVE,
          "motion-reduce:[transform:rotate(-10deg)]",
        )}
        style={{
          ...run("miyuki-physics-loaders-pebble 3.6s linear -0.6s infinite"),
          borderWidth: n((1.75 * size) / 24),
          borderRadius: PEBBLE[0].radius,
        }}
      />
    </Frame>
  );
}

export function StringLoader(props: PhysicsLoaderProps) {
  const step = (STRING_TO - STRING_FROM) / STRING_PARTS;
  return (
    <Frame {...props}>
      <Glyph>
        <g fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round">
          {Array.from({ length: STRING_PARTS }, (_, i) => {
            const from = STRING_FROM + i * step;
            return (
              <path
                key={from}
                d={`M${n(from)} 12H${n(from + step)}`}
                className={cn(MOVE, STILL)}
                style={{
                  ...run(`miyuki-physics-loaders-string-${i} 2.4s linear -0.4s infinite`, stringPart(i, STRING_STILL)),
                  transformOrigin: `${n(from + step / 2)}px 12px`,
                }}
              />
            );
          })}
        </g>
        <circle cx={STRING_FROM} cy={12} r={1.7} />
        <circle cx={STRING_TO} cy={12} r={1.7} />
      </Glyph>
    </Frame>
  );
}

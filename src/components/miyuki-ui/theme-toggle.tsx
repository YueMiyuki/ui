"use client";

import { type ReactNode, type Ref, useCallback, useEffect, useSyncExternalStore } from "react";
import type { ButtonProps as AriaButtonProps } from "react-aria-components";
import { flushSync } from "react-dom";
import { Button } from "@/components/miyuki-ui/button";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";

export type ThemeTransition =
  | "circle"
  | "ripple"
  | "bloom"
  | "wipe-left"
  | "wipe-right"
  | "wipe-up"
  | "wipe-down"
  | "diagonal"
  | "split"
  | "fade"
  | "zoom"
  | "flip"
  | "tide"
  | "flurry"
  | "none";

export interface ThemeToggleOptions {
  transition?: ThemeTransition;
  duration?: number;
  storageKey?: string;
  onThemeChange?: (theme: "light" | "dark") => void;
}

type Theme = "light" | "dark";
type Origin = Element | { x: number; y: number } | null;
type Point = { x: number; y: number; reach: number; box: DOMRect | null; radius: number };
type Settings = Required<Pick<ThemeToggleOptions, "transition" | "duration">> &
  Pick<ThemeToggleOptions, "storageKey" | "onThemeChange">;
type Run = {
  transition: ViewTransition;
  target: Theme;
  named: HTMLElement | null;
  name: string;
  animations: Animation[];
  again: (event: MouseEvent) => void;
};

const MARK = "data-miyuki-theme-toggle";
const KIND = "data-miyuki-theme-toggle-transition";
const SHEET = "miyuki-theme-toggle";
const LAYER = "miyuki-theme-toggle-button";
const NEW = "::view-transition-new(root)";
const OLD = "::view-transition-old(root)";
const CLIP = [0.45, 0.05, 0.25, 1];
const SETTLE = [0.22, 1, 0.36, 1];
const WAVE = 220;
const CELL = 28;

const v = (name: string) => `--miyuki-theme-toggle-${name}`;
const read = (name: string) => `var(${v(name)})`;
const moving = (kind: ThemeTransition) =>
  `html[${MARK}=arrive][${KIND}=${kind}]${NEW},html[${MARK}=leave][${KIND}=${kind}]${OLD}`;
const wave = encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='40'><path d='M0 20C18.38 10.55 35.26 2 55 2S91.62 10.55 110 20S145.26 38 165 38S201.62 29.45 220 20V40H0Z'/></svg>",
);
const ring = (at: number, alpha: number) =>
  `transparent calc(${read("r")} - ${at + 3}px),rgb(0 0 0/${alpha}) calc(${read("r")} - ${at}px),transparent calc(${read("r")} - ${at - 3}px)`;

const sheet = [
  ...["r", "level", "drift", "dot"].map(
    (name) => `@property ${v(name)}{syntax:"<length>";inherits:false;initial-value:0px}`,
  ),
  `html[${MARK}]${OLD},html[${MARK}]${NEW}{animation:none;mix-blend-mode:normal}`,
  `html[${MARK}=leave]${OLD}{z-index:1}`,
  `html[${MARK}]::view-transition-group(${LAYER}){animation:none}`,
  `html[${MARK}]::view-transition-old(${LAYER}){display:none}`,
  `html[${MARK}]::view-transition-new(${LAYER}){animation:none;mix-blend-mode:normal;background:var(--background);border-radius:${read("radius")}}`,
  `${moving("ripple")}{mask-image:radial-gradient(circle at ${read("x")} ${read("y")},#000 calc(${read("r")} - ${read("feather")} - 44px),transparent calc(${read("r")} - 44px),${ring(30, 0.35)},${ring(8, 0.18)});mask-repeat:no-repeat}`,
  `${moving("tide")}{mask-image:url("data:image/svg+xml,${wave}"),linear-gradient(#000,#000);mask-size:${WAVE}px 40px,100% max(0px,calc(${read("level")} + 2px));mask-repeat:repeat-x,no-repeat;mask-position:left ${read("drift")} bottom ${read("level")},0 100%}`,
  `${moving("flurry")}{mask-image:radial-gradient(circle,#000 calc(${read("dot")} - 1px),transparent ${read("dot")});mask-size:${CELL}px ${CELL}px;mask-position:calc(${read("x")} - ${CELL / 2}px) calc(${read("y")} - ${CELL / 2}px)}`,
].join("");

let active: Run | null = null;
let generation = 0;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

const readTheme = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");
const readNothing = () => undefined;
const feather = (reach: number) => Math.max(80, reach * 0.12);

function apply(next: Theme, storageKey?: string, onThemeChange?: (theme: Theme) => void) {
  const root = document.documentElement;
  const still = document.createElement("style");
  still.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(still);
  root.classList.toggle("dark", next === "dark");
  void getComputedStyle(root).opacity;
  still.remove();
  if (storageKey) {
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
  }
  onThemeChange?.(next);
}

function locate(from: Origin | undefined): Point {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const box = from && "getBoundingClientRect" in from ? from.getBoundingClientRect() : null;
  const x = box ? box.left + box.width / 2 : from && "x" in from ? from.x : w / 2;
  const y = box ? box.top + box.height / 2 : from && "y" in from ? from.y : h / 2;
  const radius = box ? Number.parseFloat(getComputedStyle(from as Element).borderTopLeftRadius) || 0 : 0;
  return { x, y, reach: Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), box, radius };
}

function release(run: Run) {
  const root = document.documentElement;
  root.removeEventListener("click", run.again);
  root.removeAttribute(MARK);
  root.removeAttribute(KIND);
  for (const name of ["x", "y", "feather", "radius"]) root.style.removeProperty(v(name));
  if (!root.getAttribute("style")) root.removeAttribute("style");
  for (const animation of run.animations) animation.cancel();
  if (run.named) {
    if (run.name) run.named.style.setProperty("view-transition-name", run.name);
    else run.named.style.removeProperty("view-transition-name");
  }
}

function play(kind: ThemeTransition, arrive: boolean, at: Point, time: number) {
  const root = document.documentElement;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const made: Animation[] = [];
  const run = (
    keyframes: PropertyIndexedKeyframes,
    [a, b, c, d] = CLIP,
    pseudoElement = arrive ? NEW : OLD,
    more?: KeyframeAnimationOptions,
  ) => {
    const direction = more?.direction ?? (arrive ? "normal" : "reverse");
    const easing =
      direction === "reverse"
        ? `cubic-bezier(${1 - c}, ${1 - d}, ${1 - a}, ${1 - b})`
        : `cubic-bezier(${a}, ${b}, ${c}, ${d})`;
    made.push(root.animate(keyframes, { duration: time, easing, fill: "both", direction, pseudoElement, ...more }));
  };
  const clip = (from: string, to: string) => run({ clipPath: [from, to] });
  const point = `${at.x}px ${at.y}px`;
  const turn = (angle: number) => `perspective(1600px) rotateX(${angle}deg)`;

  switch (kind) {
    case "circle":
      clip(`circle(0px at ${point})`, `circle(${at.reach}px at ${point})`);
      break;
    case "ripple":
      run({ [v("r")]: ["0px", `${at.reach + feather(at.reach) + 48}px`] });
      break;
    case "bloom": {
      const b = at.box;
      clip(
        b
          ? `inset(${b.top}px ${w - b.right}px ${h - b.bottom}px ${b.left}px round ${at.radius}px)`
          : `inset(${at.y}px ${w - at.x}px ${h - at.y}px ${at.x}px)`,
        "inset(0px 0px 0px 0px round 0px)",
      );
      break;
    }
    case "wipe-left":
      clip("inset(0 0 0 100%)", "inset(0 0 0 0)");
      break;
    case "wipe-right":
      clip("inset(0 100% 0 0)", "inset(0 0 0 0)");
      break;
    case "wipe-up":
      clip("inset(100% 0 0 0)", "inset(0 0 0 0)");
      break;
    case "wipe-down":
      clip("inset(0 0 100% 0)", "inset(0 0 0 0)");
      break;
    case "diagonal":
      clip("polygon(0 0, 0 0, 0 0)", "polygon(0 0, 200% 0, 0 200%)");
      break;
    case "split":
      clip("inset(0 50%)", "inset(0 0%)");
      break;
    case "fade":
      run({ opacity: [0, 1] }, SETTLE);
      break;
    case "zoom":
      run({ transform: ["scale(1.05)", "scale(1)"], opacity: [0, 1] }, SETTLE);
      run({ transform: ["scale(1)", "scale(0.96)"] }, SETTLE, arrive ? OLD : NEW);
      break;
    case "flip":
      run({ transform: [turn(0), turn(90)] }, [0.5, 0, 0.75, 0], OLD, { duration: time / 2, direction: "normal" });
      run({ transform: [turn(-90), turn(0)] }, [0.25, 1, 0.5, 1], NEW, {
        duration: time / 2,
        delay: time / 2,
        direction: "normal",
      });
      break;
    case "tide":
      run({ [v("level")]: ["-40px", `${h + 40}px`], [v("drift")]: ["0px", `${WAVE}px`] });
      break;
    case "flurry":
      run({ [v("dot")]: ["0px", `${Math.ceil(CELL * Math.SQRT1_2) + 2}px`] });
      break;
  }
  return made;
}

function switchTheme(next: Theme, from: Origin | undefined, settings: Settings) {
  const turn = ++generation;
  const commit = () => {
    if (turn === generation) apply(next, settings.storageKey, settings.onThemeChange);
  };
  if (active) {
    const previous = active;
    active = null;
    previous.transition.skipTransition();
    release(previous);
  }
  if (typeof document.startViewTransition !== "function" || settings.transition === "none" || next === readTheme()) {
    commit();
    return;
  }

  const root = document.documentElement;
  const arrive = next === "dark";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kind = reduce ? "fade" : settings.transition;
  const time = reduce ? 160 : settings.duration;
  const at = locate(from);

  if (!document.getElementById(SHEET)) {
    const style = document.createElement("style");
    style.id = SHEET;
    style.textContent = sheet;
    document.head.appendChild(style);
  }
  root.setAttribute(MARK, arrive ? "arrive" : "leave");
  root.setAttribute(KIND, kind);
  root.style.setProperty(v("x"), `${at.x}px`);
  root.style.setProperty(v("y"), `${at.y}px`);
  root.style.setProperty(v("feather"), `${feather(at.reach)}px`);
  root.style.setProperty(v("radius"), `${at.radius}px`);

  const named = kind !== "flip" && at.box && from && "style" in from ? (from as HTMLElement) : null;
  const name = named?.style.getPropertyValue("view-transition-name") ?? "";
  named?.style.setProperty("view-transition-name", LAYER);

  // while a view transition runs the browser sends presses to the root, not to the button under them
  const again = (event: MouseEvent) => {
    const box = at.box;
    if (event.target !== root || !box) return;
    const { clientX: x, clientY: y } = event;
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
      switchTheme(arrive ? "light" : "dark", from, settings);
  };
  root.addEventListener("click", again);

  const transition = document.startViewTransition(() => flushSync(commit));
  const run: Run = { transition, target: next, named, name, animations: [], again };
  active = run;
  transition.ready
    .then(() => {
      run.animations = play(kind, arrive, at, time);
    })
    .catch(() => {});
  const done = () => {
    if (active !== run) return;
    active = null;
    release(run);
  };
  transition.finished.then(done, done);
}

export function useThemeToggle({
  transition = "circle",
  duration = 520,
  storageKey,
  onThemeChange,
}: ThemeToggleOptions = {}) {
  const theme = useSyncExternalStore<Theme | undefined>(subscribe, readTheme, readNothing);

  useEffect(() => {
    if (!storageKey) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {}
    if ((saved === "light" || saved === "dark") && saved !== readTheme()) apply(saved, storageKey, onThemeChange);
  }, [storageKey]);

  const setTheme = useCallback(
    (next: Theme, from?: Origin) => switchTheme(next, from, { transition, duration, storageKey, onThemeChange }),
    [transition, duration, storageKey, onThemeChange],
  );
  const toggle = useCallback(
    (from?: Origin) => setTheme((active?.target ?? readTheme()) === "dark" ? "light" : "dark", from),
    [setTheme],
  );

  return { theme, toggle, setTheme };
}

export interface ThemeToggleProps extends Omit<AriaButtonProps, "children">, ThemeToggleOptions {
  variant?: "ghost" | "secondary" | "soft";
  size?: "sm" | "md" | "lg";
  labels?: { light: string; dark: string };
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const shapes = morphIcons.sunMoon;

export function ThemeToggle({
  variant = "ghost",
  size = "md",
  labels,
  transition,
  duration,
  storageKey,
  onThemeChange,
  onPress,
  children,
  ...props
}: ThemeToggleProps) {
  const { theme, toggle } = useThemeToggle({ transition, duration, storageKey, onThemeChange });
  const toLight = labels?.light ?? "Switch to light theme";
  const toDark = labels?.dark ?? "Switch to dark theme";
  const iconOnly = children == null;

  return (
    <Button
      aria-label={iconOnly && theme ? (theme === "dark" ? toLight : toDark) : undefined}
      {...props}
      variant={variant}
      size={size}
      onPress={(event) => {
        toggle(event.target);
        onPress?.(event);
      }}
      iconStart={
        theme ? (
          <MorphIcon shapes={shapes} shape={theme === "dark" ? "moon" : "sun"} />
        ) : (
          <>
            <MorphIcon shapes={shapes} shape="sun" className="dark:hidden" />
            <MorphIcon shapes={shapes} shape="moon" className="hidden dark:block" />
            {iconOnly ? (
              <>
                <span className="sr-only dark:hidden">{toDark}</span>
                <span className="sr-only hidden dark:inline">{toLight}</span>
              </>
            ) : null}
          </>
        )
      }
    >
      {children}
    </Button>
  );
}

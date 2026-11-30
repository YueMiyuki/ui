"use client";

import { ChevronDown } from "lucide-react";
import { animate, type MotionValue, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
  type SyntheticEvent,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ColorPicker as AriaColorPicker,
  Button,
  type Color,
  ColorArea,
  type ColorAreaState,
  ColorAreaStateContext,
  ColorField,
  ColorSlider,
  ColorSliderStateContext,
  ColorSwatch,
  ColorSwatchPicker,
  ColorSwatchPickerItem,
  ColorThumb,
  Dialog,
  DialogTrigger,
  Input,
  Popover,
  SliderTrack,
  type SliderTrackProps,
  useLocale,
} from "react-aria-components";
import { onThemeChange, toRgba } from "@/components/miyuki-ui/lib/color";
import { pointerGain } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export const defaultColorPresets = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--success)",
  "var(--foreground)",
];

const checkerImage = "repeating-conic-gradient(var(--border-strong) 0% 25%, var(--card) 0% 50%)";
const checker = `${checkerImage} 50% / 8px 8px`;

function overChecker(css: string) {
  return {
    backgroundImage: `linear-gradient(${css}, ${css}), ${checkerImage}`,
    backgroundSize: "auto, 8px 8px",
    backgroundPosition: "center",
  };
}

function hexOf(value: string, scope: Element | null) {
  const [r, g, b] = toRgba(value, scope);
  return `#${[r, g, b]
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`.toUpperCase();
}

function usePresetColors(presets: readonly string[], scope: RefObject<HTMLElement | null>) {
  const [colors, setColors] = useState<string[] | null>(null);
  const key = presets.join("|");
  useLayoutEffect(() => {
    const list = key === "" ? [] : key.split("|");
    const resolve = () => setColors(Array.from(new Set(list.map((c) => hexOf(c, scope.current)))));
    resolve();
    return onThemeChange(resolve);
  }, [key, scope]);
  return colors;
}

const thumbStyles = cn(
  "size-5 rounded-full border-2 border-white shadow-md ring-1 ring-black/20",
  "transition-[scale,box-shadow] duration-150 ease-settle motion-reduce:transition-none",
  "data-[dragging]:scale-110 data-[focus-visible]:scale-110 data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
);

const PACE = 80;
const HUSH = 160;
const MARKS = Array.from({ length: 15 }, (_, i) => i - 7);
const NICE = [1, 2, 5];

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

function advance(pos: number, d: number, gain: number, lo: number, hi: number) {
  let p = pos;
  let left = d;
  if (left > 0) {
    if (p < lo) {
      const take = Math.min(lo - p, left);
      p += take;
      left -= take;
    }
    if (left > 0 && p < hi) {
      const take = Math.min((hi - p) / gain, left);
      p += take * gain;
      left -= take;
    }
    return p + left;
  }
  if (p > hi) {
    const take = Math.max(hi - p, left);
    p += take;
    left -= take;
  }
  if (left < 0 && p > lo) {
    const take = Math.max((lo - p) / gain, left);
    p += take * gain;
    left -= take;
  }
  return p + left;
}

function graduation(px: number) {
  if (!(px > 0)) return 6;
  for (let i = 0; i < 30; i++) {
    const g = px * NICE[i % 3] * 10 ** Math.floor(i / 3);
    if (g >= 4) return g;
  }
  return px;
}

function useCue(lowest: number) {
  const cue = useMotionValue(0);
  const lit = useRef(false);
  const hush = useRef(0);
  useEffect(() => () => window.clearTimeout(hush.current), []);
  const light = (on: boolean) => {
    window.clearTimeout(hush.current);
    if (lit.current === on) return;
    lit.current = on;
    animate(cue, on ? 1 : 0, { duration: on ? 0.18 : 0.1, ease: "easeOut" });
  };
  const wait = () => {
    window.clearTimeout(hush.current);
    if (lowest < 1) hush.current = window.setTimeout(() => light(true), HUSH);
  };
  const judge = (avg: number, quick: number) => {
    if (lowest >= 1) return;
    light(lit.current ? avg < 170 && quick < 260 : quick < 130);
    wait();
  };
  return { cue, light, wait, judge };
}

const tick = "bg-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.35),0_0_2px_rgb(0_0_0/0.25)]";

function lowestOf(fine: boolean | number) {
  return fine === false ? 1 : fine === true ? 0.3 : Math.min(1, Math.max(0.05, fine));
}

function useSize(ref: RefObject<HTMLElement | null>) {
  const w = useMotionValue(1);
  const h = useMotionValue(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      w.set(Math.max(1, el.offsetWidth));
      h.set(Math.max(1, el.offsetHeight));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, w, h]);
  return { w, h };
}

const stop = (grip: RefObject<unknown>) => (event: SyntheticEvent) => {
  if (grip.current) event.stopPropagation();
};

interface AreaGrip {
  id: number;
  lastX: number;
  lastY: number;
  x: number;
  y: number;
  t: number;
  log: number[];
}

function useAreaGrip(lowest: number) {
  const { direction } = useLocale();
  const area = useRef<ColorAreaState | null>(null);
  const grip = useRef<AreaGrip | null>(null);
  const { cue, light, wait, judge } = useCue(lowest);

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = area.current;
    if (!state || grip.current) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey)) return;
    const el = event.currentTarget;
    if (el.hasAttribute("data-disabled")) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    event.stopPropagation();
    event.preventDefault();
    const onThumb = (event.target as Element).closest("[data-thumb]");
    let x: number;
    let y: number;
    if (onThumb) ({ x, y } = state.getThumbPosition());
    else {
      const px = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
      x = direction === "rtl" ? 1 - px : px;
      y = Math.min(1, Math.max(0, (event.clientY - r.top) / r.height));
      state.setColorFromPoint(x, y);
    }
    el.setPointerCapture(event.pointerId);
    el.querySelector("input")?.focus({ preventScroll: true });
    state.setDragging(true);
    grip.current = {
      id: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      x,
      y,
      t: event.timeStamp,
      log: [],
    };
    wait();
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    const state = area.current;
    if (!g || !state || g.id !== event.pointerId) return;
    const el = event.currentTarget;
    const r = el.getBoundingClientRect();
    const dx = (event.clientX - g.lastX) * (direction === "rtl" ? -1 : 1);
    const dy = event.clientY - g.lastY;
    g.lastX = event.clientX;
    g.lastY = event.clientY;
    if ((!dx && !dy) || !r.width || !r.height) return;
    const k = r.width / Math.max(1, el.offsetWidth);
    const { avg, quick } = pace(g.log, event.timeStamp, Math.hypot(dx, dy) / k, event.timeStamp - g.t);
    g.t = event.timeStamp;
    const gain = pointerGain(quick, lowest);
    g.x = advance(g.x, dx / r.width, gain, 0, 1);
    g.y = advance(g.y, dy / r.height, gain, 0, 1);
    state.setColorFromPoint(Math.min(1, Math.max(0, g.x)), Math.min(1, Math.max(0, g.y)));
    judge(avg, quick);
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    area.current?.setDragging(false);
    light(false);
  };

  const hold = stop(grip);
  const handlers =
    lowest < 1
      ? {
          onPointerDownCapture: onDown,
          onPointerMove: onMove,
          onPointerUp: onUp,
          onPointerCancel: onUp,
          onLostPointerCapture: onUp,
          onMouseDownCapture: hold,
          onTouchStartCapture: hold,
        }
      : {};
  return { area, handlers, cue };
}

function AreaCue({ into, glow }: { into: RefObject<ColorAreaState | null>; glow: MotionValue<number> }) {
  const state = useContext(ColorAreaStateContext);
  const reduce = useReducedMotion() ?? false;
  const { direction } = useLocale();
  const flip = direction === "rtl";
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(box);
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const ax = useTransform(() => sx.get() * w.get());
  const ay = useTransform(() => sy.get() * h.get());
  const across = useTransform(ax, (v) => (flip ? -v : v));
  useLayoutEffect(() => {
    into.current = state;
  });
  const { x, y } = state ? state.getThumbPosition() : { x: 0, y: 0 };
  useLayoutEffect(() => {
    sx.set(x);
    sy.set(y);
  }, [x, y, sx, sy]);
  if (!state) return null;
  const xRange = state.value.getChannelRange(state.channels.xChannel);
  const yRange = state.value.getChannelRange(state.channels.yChannel);
  const xUnit = state.xChannelStep / (xRange.maxValue - xRange.minValue || 1);
  const yUnit = state.yChannelStep / (yRange.maxValue - yRange.minValue || 1);
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0">
      <motion.div className="absolute inset-x-0 top-0 -mt-[3.5px] h-[7px]" style={{ y: ay }}>
        {MARKS.map((i) => (
          <Mark
            key={i}
            i={i}
            at={ax}
            span={w}
            unit={xUnit}
            glow={glow}
            reduce={reduce}
            reach={44}
            flip={flip}
            className={tick}
          />
        ))}
      </motion.div>
      <motion.div
        className={cn("absolute inset-y-0 w-[7px]", flip ? "right-0 -mr-[3.5px]" : "left-0 -ml-[3.5px]")}
        style={{ x: across }}
      >
        {MARKS.map((i) => (
          <Mark
            key={i}
            i={i}
            at={ay}
            span={h}
            unit={yUnit}
            glow={glow}
            reduce={reduce}
            reach={44}
            vertical
            className={tick}
          />
        ))}
      </motion.div>
    </div>
  );
}

interface BarGrip {
  id: number;
  last: number;
  pos: number;
  t: number;
  log: number[];
}

interface FineTrackProps extends Pick<SliderTrackProps, "style"> {
  lowest: number;
  className: string;
  children: ReactNode;
}

function FineTrack({ lowest, className, style, children }: FineTrackProps) {
  const state = useContext(ColorSliderStateContext);
  const reduce = useReducedMotion() ?? false;
  const { direction } = useLocale();
  const flip = direction === "rtl";
  const box = useRef<HTMLDivElement>(null);
  const grip = useRef<BarGrip | null>(null);
  const { w } = useSize(box);
  const spot = useMotionValue(0);
  const at = useTransform(() => spot.get() * w.get());
  const needle = useTransform(at, (v) => Math.round(v - 0.5) * (flip ? -1 : 1));
  const { cue, light, wait, judge } = useCue(lowest);
  const percent = state ? state.getThumbPercent(0) : 0;

  useLayoutEffect(() => {
    spot.set(percent);
  }, [percent, spot]);

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!state || state.isDisabled || grip.current) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey)) return;
    const el = event.currentTarget;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    event.stopPropagation();
    event.preventDefault();
    let pos = state.getThumbPercent(0);
    const onThumb = (event.target as Element).closest("[data-thumb]");
    if (!onThumb) {
      const p = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
      pos = flip ? 1 - p : p;
    }
    el.setPointerCapture(event.pointerId);
    state.setFocusedThumb(0);
    state.setThumbDragging(0, true);
    if (!onThumb) state.setThumbPercent(0, pos);
    grip.current = { id: event.pointerId, last: event.clientX, pos, t: event.timeStamp, log: [] };
    wait();
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || !state || g.id !== event.pointerId) return;
    const el = event.currentTarget;
    const length = el.getBoundingClientRect().width;
    const moved = (event.clientX - g.last) * (flip ? -1 : 1);
    g.last = event.clientX;
    if (!moved || !length) return;
    const k = length / Math.max(1, el.offsetWidth);
    const { avg, quick } = pace(g.log, event.timeStamp, Math.abs(moved) / k, event.timeStamp - g.t);
    g.t = event.timeStamp;
    g.pos = advance(g.pos, moved / length, pointerGain(quick, lowest), 0, 1);
    state.setThumbPercent(0, Math.min(1, Math.max(0, g.pos)));
    judge(avg, quick);
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    state?.setThumbDragging(0, false);
    light(false);
  };

  const hold = stop(grip);
  const unit = state ? state.step / (state.getThumbMaxValue(0) - state.getThumbMinValue(0) || 1) : 0.01;

  return (
    <SliderTrack
      ref={box}
      className={className}
      style={style}
      {...(lowest < 1
        ? {
            onPointerDownCapture: onDown,
            onPointerMove: onMove,
            onPointerUp: onUp,
            onPointerCancel: onUp,
            onLostPointerCapture: onUp,
            onMouseDownCapture: hold,
            onTouchStartCapture: hold,
          }
        : {})}
    >
      {children}
      {lowest < 1 && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full mt-1.5 h-[3px]">
            {MARKS.map((i) => (
              <Mark
                key={i}
                i={i}
                at={at}
                span={w}
                unit={unit}
                glow={cue}
                reduce={reduce}
                reach={26}
                flip={flip}
                className="bg-brand"
              />
            ))}
          </div>
          <motion.span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-full mt-1 h-2 w-px rounded-full bg-brand",
              flip ? "right-0" : "left-0",
            )}
            style={{ x: needle, opacity: cue }}
          />
        </>
      )}
    </SliderTrack>
  );
}

interface MarkProps {
  i: number;
  at: MotionValue<number>;
  span: MotionValue<number>;
  unit: number;
  glow: MotionValue<number>;
  reduce: boolean;
  reach: number;
  vertical?: boolean;
  flip?: boolean;
  className: string;
}

function Mark({ i, at, span, unit, glow, reduce, reach, vertical = false, flip = false, className }: MarkProps) {
  const spot = useTransform(() => {
    const g = graduation(span.get() * unit);
    return (Math.floor(at.get() / g) + i) * g;
  });
  const shift = useTransform(spot, (p) => Math.round(p - 0.5) * (flip ? -1 : 1));
  const opacity = useTransform(() => {
    const p = spot.get();
    const a = at.get();
    const s = span.get();
    const c = glow.get();
    const g = graduation(s * unit);
    const u = (p - a) / (Math.max(reach, g * 1.6) * (reduce ? 1 : 0.4 + 0.6 * c));
    if (p < -0.5 || p > s + 0.5 || Math.abs(u) >= 1) return 0;
    return c * (1 - u * u) ** 2;
  });
  return (
    <motion.span
      className={cn(
        "absolute rounded-full",
        vertical ? "top-0 left-0 h-px w-full" : cn("top-0 h-full w-px", flip ? "right-0" : "left-0"),
        className,
      )}
      style={vertical ? { y: shift, opacity } : { x: shift, opacity }}
    />
  );
}

function PanelContents({
  presets,
  showAlpha,
  lowest,
}: {
  presets: readonly string[];
  showAlpha: boolean;
  lowest: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const colors = usePresetColors(presets, root);
  const { area, handlers, cue } = useAreaGrip(lowest);

  return (
    <div ref={root} className="flex w-60 max-w-full flex-col gap-3">
      <ColorArea
        colorSpace="hsb"
        xChannel="saturation"
        yChannel="brightness"
        className="relative h-[180px] w-full shrink-0 cursor-crosshair rounded-lg ring-1 ring-foreground/10 ring-inset data-[disabled]:cursor-not-allowed"
        {...handlers}
      >
        <AreaCue into={area} glow={cue} />
        <ColorThumb data-thumb="" className={thumbStyles} />
      </ColorArea>

      <ColorSlider colorSpace="hsb" channel="hue" className="py-1">
        <FineTrack lowest={lowest} className="relative h-3 w-full rounded-full ring-1 ring-foreground/10 ring-inset">
          <ColorThumb data-thumb="" className={cn(thumbStyles, "top-1/2")} />
        </FineTrack>
      </ColorSlider>

      {showAlpha && (
        <ColorSlider colorSpace="hsb" channel="alpha" className="py-1">
          <FineTrack
            lowest={lowest}
            className="relative h-3 w-full rounded-full ring-1 ring-foreground/10 ring-inset"
            style={({ defaultStyle }) => ({
              ...defaultStyle,
              background: `${defaultStyle.background}, ${checker}`,
            })}
          >
            <ColorThumb
              data-thumb=""
              className={cn(thumbStyles, "top-1/2")}
              style={({ defaultStyle, color }) => ({
                ...defaultStyle,
                ...overChecker(color.toString("css")),
              })}
            />
          </FineTrack>
        </ColorSlider>
      )}

      <div className="flex items-center gap-2">
        <ColorSwatch
          className="size-8 shrink-0 rounded-md ring-1 ring-foreground/10 ring-inset"
          style={({ defaultStyle, color }) => ({ ...defaultStyle, ...overChecker(color.toString("css")) })}
        />
        <ColorField aria-label="Hex" className="min-w-0 flex-1">
          <Input
            className={({ isHovered, isFocused, isInvalid }) =>
              cn(
                "h-8 w-full min-w-0 rounded-md border bg-card px-2.5 text-sm text-foreground uppercase tabular-nums shadow-xs outline-none",
                "transition-[border-color,box-shadow] duration-150 ease-settle",
                isInvalid
                  ? "border-destructive"
                  : isFocused
                    ? "border-brand ring-[3px] ring-ring"
                    : isHovered
                      ? "border-border-strong"
                      : "border-input",
              )
            }
          />
        </ColorField>
      </div>

      {presets.length > 0 && (
        <div className="border-t border-border pt-3">
          {colors == null ? (
            <div aria-hidden="true" className="h-7" />
          ) : (
            <ColorSwatchPicker aria-label="Presets" className="flex flex-wrap justify-between gap-y-2">
              {colors.map((hex) => (
                <ColorSwatchPickerItem
                  key={hex}
                  color={hex}
                  className={({ isSelected, isFocusVisible }) =>
                    cn(
                      "relative size-7 cursor-default rounded-full p-0.5 outline-none",
                      "transition-[box-shadow,scale] duration-150 ease-settle data-[pressed]:scale-[0.92] motion-reduce:transition-none",
                      isSelected && "ring-2 ring-foreground/70",
                      isFocusVisible && "ring-[3px] ring-ring",
                    )
                  }
                >
                  <ColorSwatch className="size-full rounded-full ring-1 ring-foreground/10 ring-inset" />
                </ColorSwatchPickerItem>
              ))}
            </ColorSwatchPicker>
          )}
        </div>
      )}
    </div>
  );
}

interface SharedProps {
  value?: string | Color;
  defaultValue?: string | Color;
  onChange?: (color: Color) => void;
  presets?: readonly string[];
  showAlpha?: boolean;
  fine?: boolean | number;
}

export interface ColorPickerPanelProps extends SharedProps {
  label?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export function ColorPickerPanel({
  label,
  value,
  defaultValue = "#2F7FC1",
  onChange,
  presets = defaultColorPresets,
  showAlpha = false,
  fine = true,
  className,
  ref,
}: ColorPickerPanelProps) {
  const labelId = useId();
  return (
    <AriaColorPicker value={value} defaultValue={defaultValue} onChange={onChange}>
      <div
        ref={ref}
        role="group"
        aria-labelledby={label != null ? labelId : undefined}
        className={cn("flex w-fit flex-col gap-3", className)}
      >
        {label != null && (
          <span id={labelId} className="text-sm font-medium text-foreground [text-box:trim-start_cap_alphabetic]">
            {label}
          </span>
        )}
        <PanelContents presets={presets} showAlpha={showAlpha} lowest={lowestOf(fine)} />
      </div>
    </AriaColorPicker>
  );
}

const keyframes = `
@keyframes miyuki-color-picker-in {
  from { opacity: 0; transform: translateY(calc(var(--miyuki-color-picker-dir, -1) * 4px)) scale(0.96); }
}
@keyframes miyuki-color-picker-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-color-picker-fade-in { from { opacity: 0; } }
@keyframes miyuki-color-picker-fade-out { to { opacity: 0; } }
`;

export interface ColorPickerProps extends SharedProps {
  label?: ReactNode;
  description?: ReactNode;
  isDisabled?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export function ColorPicker({
  label,
  description,
  value,
  defaultValue = "#2F7FC1",
  onChange,
  presets = defaultColorPresets,
  showAlpha = false,
  fine = true,
  isDisabled = false,
  className,
  ref,
}: ColorPickerProps) {
  const labelId = useId();
  const valueId = useId();
  const descriptionId = useId();

  return (
    <AriaColorPicker value={value} defaultValue={defaultValue} onChange={onChange}>
      {({ color }) => {
        const alpha = color.getChannelValue("alpha");
        return (
          <div ref={ref} className={cn("flex flex-col gap-1.5", isDisabled && "opacity-50", className)}>
            <style href="miyuki-color-picker" precedence="miyuki">
              {keyframes}
            </style>
            {label != null && (
              <span id={labelId} className="w-fit text-sm font-medium text-foreground">
                {label}
              </span>
            )}
            <DialogTrigger>
              <Button
                isDisabled={isDisabled}
                aria-labelledby={label != null ? `${labelId} ${valueId}` : valueId}
                aria-describedby={description != null ? descriptionId : undefined}
                className={({ isHovered, isFocusVisible, isPressed }) => {
                  const active = isFocusVisible || isPressed;
                  return cn(
                    "flex h-9 w-full min-w-0 cursor-default items-center gap-2.5 rounded-lg border bg-card ps-2 pe-2.5 text-start text-sm text-foreground shadow-xs outline-none select-none",
                    "transition-[border-color,box-shadow] duration-150 ease-settle data-[disabled]:cursor-not-allowed",
                    active ? "border-brand" : isHovered ? "border-border-strong" : "border-input",
                    active && "ring-[3px] ring-ring",
                  );
                }}
              >
                <ColorSwatch
                  className="size-5 shrink-0 rounded-full ring-1 ring-foreground/15 ring-inset"
                  style={({ defaultStyle, color: c }) => ({ ...defaultStyle, ...overChecker(c.toString("css")) })}
                />
                <span id={valueId} className="min-w-0 flex-1 truncate tabular-nums">
                  {color.toString("hex")}
                  {alpha < 1 && <span className="text-muted-foreground"> · {Math.round(alpha * 100)}%</span>}
                </span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </Button>
              <Popover
                placement="bottom start"
                offset={6}
                className={cn(
                  "overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg outline-none",
                  "[--miyuki-color-picker-ox:19px] [&[dir=rtl]]:[--miyuki-color-picker-ox:calc(100%_-_19px)]",
                  "origin-[var(--miyuki-color-picker-ox)_var(--miyuki-color-picker-oy,0px)] data-[placement=top]:[--miyuki-color-picker-oy:100%]",
                  "data-[placement=top]:[--miyuki-color-picker-dir:1]",
                  "data-[entering]:animate-[miyuki-color-picker-in_200ms_cubic-bezier(0.22,1,0.36,1)]",
                  "data-[exiting]:animate-[miyuki-color-picker-out_120ms_ease-in_forwards]",
                  "motion-reduce:data-[entering]:animate-[miyuki-color-picker-fade-in_120ms_ease-out]",
                  "motion-reduce:data-[exiting]:animate-[miyuki-color-picker-fade-out_100ms_ease-in_forwards]",
                )}
              >
                <Dialog
                  aria-labelledby={label != null ? labelId : undefined}
                  aria-label={label == null ? "Colour" : undefined}
                  className="outline-none"
                >
                  <PanelContents presets={presets} showAlpha={showAlpha} lowest={lowestOf(fine)} />
                </Dialog>
              </Popover>
            </DialogTrigger>
            {description != null && (
              <p id={descriptionId} className="text-[13px] leading-5 text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        );
      }}
    </AriaColorPicker>
  );
}

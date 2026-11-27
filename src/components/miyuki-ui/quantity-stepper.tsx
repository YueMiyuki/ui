"use client";

import { Minus, Plus } from "lucide-react";
import { AnimatePresence, animate, motion, type Transition, useReducedMotion, type Variants } from "motion/react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  composeRenderProps,
  Group,
  Input,
  NumberField,
  type NumberFieldProps,
  type NumberFieldState,
  useLocale,
} from "react-aria-components";
import { cn } from "@/lib/utils";

export type QuantityStepperSize = "sm" | "md" | "lg";

export interface QuantityStepperProps extends Omit<NumberFieldProps, "children"> {
  size?: QuantityStepperSize;
  increaseLabel?: string;
  decreaseLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

export interface RollingNumberProps extends Omit<ComponentProps<"span">, "children"> {
  value: number;
  formatOptions?: Intl.NumberFormatOptions;
  ref?: Ref<HTMLSpanElement>;
}

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const INSTANT: Transition = { duration: 0 };
const FADE: Transition = { duration: 0.12 };

const roll: Variants = {
  enter: (dir: number) => ({ y: dir > 0 ? "100%" : "-100%", opacity: 0 }),
  rest: { y: "0%", opacity: 1 },
  leave: (dir: number) => ({ y: dir > 0 ? "-100%" : "100%", opacity: 0 }),
};

const fade: Variants = {
  enter: { opacity: 0 },
  rest: { opacity: 1 },
  leave: { opacity: 0 },
};

function useFormat(formatOptions?: Intl.NumberFormatOptions) {
  const { locale } = useLocale();
  const key = JSON.stringify(formatOptions ?? {});
  return useMemo(() => new Intl.NumberFormat(locale, JSON.parse(key) as Intl.NumberFormatOptions), [locale, key]);
}

function Slot({ char, dir, fresh, reduce }: { char: string; dir: number; fresh: boolean; reduce: boolean }) {
  return (
    <motion.span
      className="relative inline-flex justify-center overflow-hidden"
      initial={fresh ? { width: 0 } : false}
      animate={{ width: char ? "auto" : 0 }}
      transition={reduce ? INSTANT : SETTLE}
    >
      <span className="invisible">0</span>
      <AnimatePresence initial={fresh} custom={dir}>
        <motion.span
          key={char || "none"}
          custom={dir}
          variants={reduce ? fade : roll}
          initial="enter"
          animate="rest"
          exit="leave"
          transition={reduce ? FADE : SETTLE}
          className="absolute inset-0 flex justify-center whitespace-pre"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

interface Figure {
  lead: string;
  whole: string;
  groups: Map<number, string>;
  point: string;
  fraction: string;
  tail: string;
}

function figureOf(value: number, fmt: Intl.NumberFormat): Figure {
  const out: Figure = { lead: "", whole: "", groups: new Map(), point: "", fraction: "", tail: "" };
  if (Number.isNaN(value)) return out;
  const marks: [number, string][] = [];
  let numeric = false;
  for (const part of fmt.formatToParts(value)) {
    if (part.type === "integer") {
      out.whole += part.value;
      numeric = true;
    } else if (part.type === "group") marks.push([out.whole.length, part.value]);
    else if (part.type === "decimal") {
      out.point = part.value;
      numeric = true;
    } else if (part.type === "fraction") out.fraction += part.value;
    else if (numeric) out.tail += part.value;
    else out.lead += part.value;
  }
  for (const [at, char] of marks) out.groups.set(out.whole.length - at, char);
  return out;
}

const MARK: Transition = { width: SETTLE, opacity: { duration: 0.18, ease: "easeOut" } };
const MARK_REDUCED: Transition = { width: INSTANT, opacity: FADE };

function Mark({ char, fresh, reduce }: { char: string; fresh: boolean; reduce: boolean }) {
  const [kept, setKept] = useState(char);
  if (char && char !== kept) setKept(char);
  return (
    <motion.span
      className="inline-block overflow-hidden whitespace-pre"
      initial={fresh && char ? { width: 0, opacity: 0 } : false}
      animate={char ? { width: "auto", opacity: 1 } : { width: 0, opacity: 0 }}
      transition={reduce ? MARK_REDUCED : MARK}
    >
      {kept}
    </motion.span>
  );
}

function Rolling({ value, fmt }: { value: number; fmt: Intl.NumberFormat }) {
  const reduce = useReducedMotion() === true;
  const figure = figureOf(value, fmt);
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState(1);
  const [places, setPlaces] = useState(figure.whole.length);
  const [decimals, setDecimals] = useState(figure.fraction.length);
  const [ready, setReady] = useState(false);
  if (!Object.is(shown, value)) {
    setShown(value);
    if (!Number.isNaN(value) && !Number.isNaN(shown)) setDir(value > shown ? 1 : -1);
  }
  if (figure.whole.length > places) setPlaces(figure.whole.length);
  if (figure.fraction.length > decimals) setDecimals(figure.fraction.length);
  useEffect(() => setReady(true), []);

  const items = [];
  for (let p = places - 1; p >= 0; p--) {
    const char = figure.whole[figure.whole.length - 1 - p] ?? "";
    items.push(<Slot key={`d${p}`} char={char} dir={dir} fresh={ready} reduce={reduce} />);
    if (p > 0) items.push(<Mark key={`g${p}`} char={figure.groups.get(p) ?? ""} fresh={ready} reduce={reduce} />);
  }
  if (decimals > 0) {
    items.push(<Mark key="point" char={figure.point} fresh={ready} reduce={reduce} />);
    for (let i = 0; i < decimals; i++) {
      items.push(<Slot key={`f${i}`} char={figure.fraction[i] ?? ""} dir={dir} fresh={ready} reduce={reduce} />);
    }
  }
  return (
    <>
      {figure.lead && <span className="whitespace-pre">{figure.lead}</span>}
      {items}
      {figure.tail && <span className="whitespace-pre">{figure.tail}</span>}
    </>
  );
}

export function RollingNumber({ value, formatOptions, className, ...props }: RollingNumberProps) {
  const fmt = useFormat(formatOptions);
  const text = Number.isNaN(value) ? "" : fmt.format(value);
  return (
    <span {...props} className={cn("inline-flex whitespace-nowrap tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex">
        <Rolling value={value} fmt={fmt} />
      </span>
    </span>
  );
}

const SIZES: Record<QuantityStepperSize, { pill: string; button: string; icon: number; text: string; figure: string }> =
  {
    sm: { pill: "h-8", button: "size-6", icon: 13, text: "text-[13px]", figure: "min-w-[2.6ch] px-1" },
    md: { pill: "h-9", button: "size-7", icon: 14, text: "text-sm", figure: "min-w-[2.8ch] px-1.5" },
    lg: { pill: "h-11", button: "size-9", icon: 16, text: "text-base", figure: "min-w-[3ch] px-2" },
  };

const STEP_KEYS: Record<string, number> = { ArrowUp: 1, PageUp: 1, End: 1, ArrowDown: -1, PageDown: -1, Home: -1 };

function Pill({
  state,
  size,
  formatOptions,
  locked,
  labels,
}: {
  state: NumberFieldState;
  size: QuantityStepperSize;
  formatOptions?: Intl.NumberFormatOptions;
  locked: boolean;
  labels: [string, string];
}) {
  const reduce = useReducedMotion() === true;
  const s = SIZES[size];
  const fmt = useFormat(formatOptions);
  const figure = useRef<HTMLSpanElement>(null);
  const latest = useRef(state);
  const hold = useRef<number | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [pressed, setPressed] = useState(0);

  useEffect(() => {
    latest.current = state;
  });
  useEffect(() => () => clearTimeout(hold.current), []);

  const value = state.numberValue;

  const nudge = (dir: number) => {
    const el = figure.current;
    if (!el || reduce) return;
    animate(
      el,
      { y: [0, -3 * dir, 0] },
      { duration: 0.34, times: [0, 0.26, 1], ease: ["easeOut", [0.22, 1, 0.36, 1]] },
    );
  };

  const step = (dir: number) => {
    const st = latest.current;
    if (dir > 0 ? !st.canIncrement : !st.canDecrement) {
      nudge(dir);
      return false;
    }
    if (dir > 0) st.increment();
    else st.decrement();
    return true;
  };

  const release = () => {
    clearTimeout(hold.current);
    hold.current = undefined;
    setPressed(0);
  };

  const press = (dir: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (locked || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    clearTimeout(hold.current);
    setPressed(dir);
    setEditing(false);
    if (!step(dir)) return;
    let gap = 150;
    const again = () => {
      if (!step(dir)) {
        hold.current = undefined;
        return;
      }
      gap = Math.max(40, gap * 0.8);
      hold.current = window.setTimeout(again, gap);
    };
    hold.current = window.setTimeout(again, 420);
  };

  const click = (dir: number) => (event: MouseEvent<HTMLButtonElement>) => {
    if (locked || event.detail !== 0) return;
    setEditing(false);
    step(dir);
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const dir = STEP_KEYS[event.key];
    if (dir) {
      setEditing(false);
      if (dir > 0 ? !state.canIncrement : !state.canDecrement) nudge(dir);
    } else if (event.key === "Enter") setEditing(false);
  };

  const button = (dir: number) => {
    const limit = dir > 0 ? !state.canIncrement : !state.canDecrement;
    const Icon = dir > 0 ? Plus : Minus;
    return (
      <button
        type="button"
        tabIndex={-1}
        aria-label={dir > 0 ? labels[1] : labels[0]}
        aria-disabled={limit || locked || undefined}
        disabled={locked}
        data-pressed={pressed === dir || undefined}
        onPointerDown={press(dir)}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onClick={click(dir)}
        className={cn(
          "grid shrink-0 cursor-default touch-manipulation place-items-center rounded-full text-muted-foreground outline-none select-none",
          "transition-[scale,background-color,color,opacity] duration-150 ease-settle data-[pressed]:duration-75",
          "data-[pressed]:scale-[0.92]",
          limit
            ? "opacity-40"
            : "hover:bg-accent hover:text-foreground data-[pressed]:bg-brand-soft data-[pressed]:text-brand-strong",
          s.button,
        )}
      >
        <Icon aria-hidden="true" size={s.icon} strokeWidth={2.25} />
      </button>
    );
  };

  return (
    <Group
      className={({ isFocusWithin, isHovered }) =>
        cn(
          "relative inline-flex items-center rounded-full border bg-card p-[3px] shadow-xs",
          "transition-[border-color,box-shadow] duration-150 ease-settle",
          isFocusWithin ? "border-brand ring-[3px] ring-ring" : isHovered ? "border-border-strong" : "border-input",
          s.pill,
        )
      }
    >
      {button(-1)}
      <span
        className={cn(
          "relative flex h-full items-center justify-center self-stretch font-medium text-foreground tabular-nums",
          s.text,
          s.figure,
        )}
        style={editing ? { minWidth: `${state.inputValue.length + 1}ch` } : undefined}
      >
        <motion.span
          ref={figure}
          aria-hidden="true"
          className={cn("pointer-events-none inline-flex", editing && "opacity-0")}
        >
          <Rolling value={value} fmt={fmt} />
        </motion.span>
        <Input
          onKeyDown={keyDown}
          onInput={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          className={cn(
            "absolute inset-0 w-full min-w-0 bg-transparent text-center tabular-nums outline-none",
            "caret-brand selection:bg-brand/25",
            editing ? "text-foreground" : "text-transparent",
          )}
        />
      </span>
      {button(1)}
    </Group>
  );
}

export function QuantityStepper({
  size = "md",
  minValue = 0,
  increaseLabel = "Increase",
  decreaseLabel = "Decrease",
  formatOptions,
  className,
  ...props
}: QuantityStepperProps) {
  return (
    <NumberField
      {...props}
      minValue={minValue}
      formatOptions={formatOptions}
      className={composeRenderProps(className, (cls) => cn("inline-flex data-[disabled]:opacity-50", cls))}
    >
      {({ state, isDisabled, isReadOnly }) => (
        <Pill
          state={state}
          size={size}
          formatOptions={formatOptions}
          locked={isDisabled || isReadOnly}
          labels={[decreaseLabel, increaseLabel]}
        />
      )}
    </NumberField>
  );
}

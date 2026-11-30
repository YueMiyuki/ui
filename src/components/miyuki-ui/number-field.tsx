"use client";

import { CircleAlert, Minus, Plus } from "lucide-react";
import {
  type MouseEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
  useRef,
  useState,
} from "react";
import {
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
  Button,
  composeRenderProps,
  FieldError,
  Group,
  Input,
  Label,
  type NumberFieldRenderProps,
  Text,
  type ValidationResult,
} from "react-aria-components";
import { cn } from "@/lib/utils";

export type NumberFieldSize = "sm" | "md" | "lg";

const heights: Record<NumberFieldSize, string> = { sm: "h-8", md: "h-9", lg: "h-11" };
const padStart: Record<NumberFieldSize, string> = { sm: "ps-2.5", md: "ps-3", lg: "ps-3.5" };
const stepWidth: Record<NumberFieldSize, string> = { sm: "w-7", md: "w-8", lg: "w-10" };
const PACE = 80;
const NOTCH = 8;
const SLOW = 120;
const FAST = 600;

function decimals(n: number) {
  const text = String(n);
  const e = text.indexOf("e-");
  if (e >= 0) return Number(text.slice(e + 2));
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

function snap(value: number, step: number, min?: number, max?: number) {
  const lo = min == null || Number.isNaN(min) ? -Infinity : min;
  const hi = max == null || Number.isNaN(max) ? Infinity : max;
  const origin = Number.isFinite(lo) ? lo : 0;
  const digits = Math.max(decimals(step), Number.isFinite(lo) ? decimals(lo) : 0);
  let next = Number((origin + Math.round((value - origin) / step) * step).toFixed(digits));
  if (next > hi) next = Number((origin + Math.floor((hi - origin) / step) * step).toFixed(digits));
  if (next < lo) next = Number((origin + Math.ceil((lo - origin) / step) * step).toFixed(digits));
  return Math.min(hi, Math.max(lo, next));
}

function notches(speed: number) {
  const t = Math.min(1, Math.max(0, (speed - SLOW) / (FAST - SLOW)));
  return 1 + 9 * t * t * (3 - 2 * t);
}

interface Scrub {
  id: number;
  x: number;
  t: number;
  log: number[];
  travel: number;
  acc: number;
  value: number;
  live: boolean;
}

function useScrub({
  state,
  step,
  input,
  enabled,
  onScrub,
}: {
  state: NumberFieldRenderProps["state"];
  step: number;
  input: RefObject<HTMLInputElement | null>;
  enabled: boolean;
  onScrub: (on: boolean) => void;
}) {
  const scrub = useRef<Scrub | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLLabelElement>) => {
    if (!enabled || event.pointerType === "touch" || event.button !== 0 || scrub.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub.current = {
      id: event.pointerId,
      x: event.clientX,
      t: event.timeStamp,
      log: [],
      travel: 0,
      acc: 0,
      value: state.numberValue,
      live: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLLabelElement>) => {
    const s = scrub.current;
    if (!s || s.id !== event.pointerId) return;
    const el = event.currentTarget;
    const k = el.getBoundingClientRect().width / Math.max(1, el.offsetWidth) || 1;
    const dx = (event.clientX - s.x) / k;
    s.x = event.clientX;
    if (!dx) return;
    const span = Math.min(Math.max(event.timeStamp - s.t, 0), 20);
    s.t = event.timeStamp;
    s.log.push(event.timeStamp, Math.abs(dx), span);
    while (s.log.length > 3 && s.log[0] < event.timeStamp - PACE) s.log.splice(0, 3);
    let dist = 0;
    let time = 0;
    for (let i = 0; i < s.log.length; i += 3) {
      dist += s.log[i + 1];
      time += s.log[i + 2];
    }
    if (!s.live) {
      s.travel += Math.abs(dx);
      if (s.travel < 3) return;
      s.live = true;
      if (Number.isNaN(s.value)) s.value = snap(0, step, state.minValue, state.maxValue);
      input.current?.focus({ preventScroll: true });
      onScrub(true);
    }
    const speed = time > 0 ? (dist * 1000) / time : 0;
    const boost = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
    s.acc += (dx / NOTCH) * notches(speed) * boost;
    const n = Math.trunc(s.acc);
    if (!n) return;
    s.acc -= n;
    const next = snap(s.value + n * step, step, state.minValue, state.maxValue);
    if (next === s.value) {
      s.acc = 0;
      return;
    }
    s.value = next;
    state.setNumberValue(next);
  };

  const end = (event: ReactPointerEvent<HTMLLabelElement>) => {
    const s = scrub.current;
    if (!s || s.id !== event.pointerId) return;
    scrub.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (s.live) {
      state.commitValidation();
      onScrub(false);
    } else if (event.type === "pointerup") input.current?.focus();
  };

  return enabled
    ? { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end }
    : {};
}

function ScrubLabel({
  state,
  step,
  input,
  enabled,
  onScrub,
  children,
}: {
  state: NumberFieldRenderProps["state"];
  step: number;
  input: RefObject<HTMLInputElement | null>;
  enabled: boolean;
  onScrub: (on: boolean) => void;
  children: ReactNode;
}) {
  const handlers = useScrub({ state, step, input, enabled, onScrub });
  return (
    <Label
      {...handlers}
      className={cn("w-fit text-sm font-medium text-foreground", enabled && "cursor-ew-resize select-none")}
    >
      {children}
    </Label>
  );
}

function fieldBox({
  isHovered,
  isFocused,
  isInvalid,
  isReadOnly,
}: {
  isHovered: boolean;
  isFocused: boolean;
  isInvalid: boolean;
  isReadOnly: boolean;
}) {
  return cn(
    "rounded-lg border text-sm text-foreground outline-none",
    "transition-[border-color,box-shadow,background-color] duration-150 ease-settle",
    isReadOnly ? "bg-muted shadow-none" : "bg-card shadow-xs",
    isInvalid
      ? "border-destructive"
      : isFocused
        ? "border-brand"
        : isHovered && !isReadOnly
          ? "border-border-strong"
          : "border-input",
    isFocused && "ring-[3px]",
    isFocused && (isInvalid ? "ring-destructive/25" : "ring-ring"),
  );
}

export interface NumberFieldProps extends Omit<AriaNumberFieldProps, "children"> {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode | ((validation: ValidationResult) => ReactNode);
  placeholder?: string;
  size?: NumberFieldSize;
  scrub?: boolean;
  fieldClassName?: string;
  ref?: Ref<HTMLDivElement>;
}

export function NumberField({
  label,
  description,
  errorMessage,
  placeholder,
  size = "md",
  scrub = true,
  className,
  fieldClassName,
  isReadOnly = false,
  ...props
}: NumberFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const step = props.step ?? (props.formatOptions?.style === "percent" ? 0.01 : 1);

  function focusInput(event: MouseEvent) {
    if (event.target === inputRef.current || (event.target as Element).closest("button")) return;
    event.preventDefault();
    inputRef.current?.focus();
  }

  const stepper = cn(
    "flex h-full shrink-0 cursor-default items-center justify-center border-s border-input text-muted-foreground outline-none select-none",
    "transition-[background-color,color] duration-300 ease-settle data-[pressed]:duration-0",
    "data-[hovered]:bg-accent data-[hovered]:text-foreground",
    "data-[pressed]:bg-brand-soft data-[pressed]:text-brand-strong",
    "data-[focus-visible]:bg-accent data-[focus-visible]:text-foreground",
    "data-[disabled]:cursor-not-allowed data-[disabled]:bg-transparent data-[disabled]:text-muted-foreground/45",
    size === "lg" ? "[&_svg]:size-4" : "[&_svg]:size-3.5",
    stepWidth[size],
  );

  return (
    <AriaNumberField
      {...props}
      isReadOnly={isReadOnly}
      className={composeRenderProps(className, (cls) =>
        cn("group/field flex flex-col gap-1.5 data-[disabled]:opacity-50", cls),
      )}
    >
      {({ isInvalid, isDisabled, state }) => (
        <>
          {label != null && (
            <ScrubLabel
              state={state}
              step={step > 0 ? step : 1}
              input={inputRef}
              enabled={scrub && !isDisabled && !isReadOnly}
              onScrub={setScrubbing}
            >
              {label}
            </ScrubLabel>
          )}
          <Group
            onMouseDown={focusInput}
            className={(state) =>
              cn(
                fieldBox({
                  isHovered: state.isHovered,
                  isFocused: state.isFocusWithin || scrubbing,
                  isInvalid: state.isInvalid,
                  isReadOnly,
                }),
                "flex w-full items-center overflow-hidden data-[disabled]:cursor-not-allowed",
                heights[size],
                fieldClassName,
              )
            }
          >
            <Input
              ref={inputRef}
              placeholder={placeholder}
              className={cn(
                "h-full w-full min-w-0 flex-1 bg-transparent pe-2 text-sm text-foreground tabular-nums outline-none",
                "placeholder:text-muted-foreground data-[disabled]:cursor-not-allowed",
                padStart[size],
              )}
            />
            {!isReadOnly && (
              <>
                <Button slot="decrement" className={stepper}>
                  <Minus aria-hidden="true" strokeWidth={2} />
                </Button>
                <Button slot="increment" className={stepper}>
                  <Plus aria-hidden="true" strokeWidth={2} />
                </Button>
              </>
            )}
          </Group>
          {description != null && !isInvalid && (
            <Text slot="description" className="text-[13px] leading-5 text-muted-foreground">
              {description}
            </Text>
          )}
          <FieldError className="flex items-start gap-1.5 text-[13px] leading-5 text-destructive empty:hidden">
            {(validation) => {
              const message =
                typeof errorMessage === "function"
                  ? errorMessage(validation)
                  : (errorMessage ?? validation.validationErrors.join(" "));
              if (message == null || message === "") return null;
              return (
                <>
                  <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
                  <span>{message}</span>
                </>
              );
            }}
          </FieldError>
        </>
      )}
    </AriaNumberField>
  );
}

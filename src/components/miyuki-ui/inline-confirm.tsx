"use client";

import { Trash2 } from "lucide-react";
import {
  AnimatePresence,
  type AnimationPlaybackControls,
  animate,
  motion,
  type Transition,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button as AriaButton, type PressEvent } from "react-aria-components";
import { type MisclickReason, useMisclickGuard } from "@/components/miyuki-ui/pointer-intent";
import { Spinner } from "@/components/miyuki-ui/spinner";
import { cn } from "@/lib/utils";

export type InlineConfirmTone = "destructive" | "default";
export type InlineConfirmSize = "sm" | "md" | "lg";

export interface InlineConfirmProps extends Omit<ComponentProps<"div">, "children"> {
  label?: ReactNode;
  icon?: ReactNode;
  question?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  holdHint?: string;
  hold?: number;
  timeout?: number;
  onConfirm?: () => unknown;
  doneLabel?: string;
  onUndo?: () => unknown;
  undoLabel?: string;
  undoingLabel?: string;
  undoWindow?: number;
  onSettled?: () => void;
  tone?: InlineConfirmTone;
  guard?: boolean;
  size?: InlineConfirmSize;
  isDisabled?: boolean;
  ref?: Ref<HTMLDivElement>;
}

type Stage = "rest" | "asking" | "working" | "done" | "undoing";

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const FILL: Transition = { type: "spring", stiffness: 500, damping: 30 };
const EASE = [0.22, 1, 0.36, 1] as const;
const FILL_VAR = "--miyuki-inline-confirm-fill";

const sizes: Record<
  InlineConfirmSize,
  { pill: string; rest: string; plain: string; ask: string; inner: string; mark: string; done: string; end: string }
> = {
  sm: {
    pill: "h-8",
    rest: "ps-2.5 pe-3",
    plain: "px-3",
    ask: "ps-3 pe-[3px] gap-2",
    inner: "h-6 px-2.5 text-[13px]",
    mark: "size-[18px]",
    done: "ps-1.5 gap-2",
    end: "pe-3",
  },
  md: {
    pill: "h-9",
    rest: "ps-3 pe-3.5",
    plain: "px-3.5",
    ask: "ps-3.5 pe-[3px] gap-2.5",
    inner: "h-7 px-3",
    mark: "size-5",
    done: "ps-[7px] gap-2",
    end: "pe-3.5",
  },
  lg: {
    pill: "h-11",
    rest: "ps-4.5 pe-5",
    plain: "px-5",
    ask: "ps-5 pe-[3px] gap-3",
    inner: "h-9 px-4",
    mark: "size-6.5",
    done: "ps-2 gap-2.5",
    end: "pe-5",
  },
};

const tones: Record<InlineConfirmTone, { soft: string; fill: string }> = {
  destructive: {
    soft: "bg-destructive-soft text-destructive-strong data-[hovered]:bg-[color-mix(in_oklab,var(--destructive-soft),var(--destructive)_14%)]",
    fill: "bg-destructive text-destructive-foreground",
  },
  default: {
    soft: "bg-secondary text-secondary-foreground data-[hovered]:bg-accent",
    fill: "bg-primary text-primary-foreground",
  },
};

const said: Record<MisclickReason, string> = {
  appeared: "Not pressed: it had only just appeared. Press again if you meant to.",
  moved: "Not pressed: it moved under the pointer as you clicked. Press again if you meant to.",
  fast: "Not pressed: the pointer was still moving fast. Press again if you meant to.",
};

const styles = `
@keyframes miyuki-inline-confirm-shrug {
  0% { translate: 0 0; }
  20% { translate: -3px 0; }
  46% { translate: 3px 0; }
  70% { translate: -1.5px 0; }
  100% { translate: 0 0; }
}
@keyframes miyuki-inline-confirm-ring {
  0% { outline-color: color-mix(in oklab, var(--foreground) 55%, transparent); outline-offset: 0px; }
  45% { outline-color: color-mix(in oklab, var(--foreground) 40%, transparent); outline-offset: 1px; }
  100% { outline-color: color-mix(in oklab, var(--foreground) 0%, transparent); outline-offset: 2px; }
}
[data-miyuki-inline-confirm-guard][data-misclick] {
  outline: 1px solid transparent;
  animation: miyuki-inline-confirm-shrug 320ms cubic-bezier(0.3, 0.7, 0.4, 1), miyuki-inline-confirm-ring 600ms ease-out forwards;
}
@media (prefers-reduced-motion: reduce) {
  [data-miyuki-inline-confirm-guard][data-misclick] { animation: miyuki-inline-confirm-ring 600ms ease-out forwards; }
}
`;

const ghost =
  "inline-flex shrink-0 cursor-default items-center justify-center rounded-full font-medium whitespace-nowrap text-foreground outline-none select-none transition-[background-color,scale,opacity] duration-150 ease-settle data-[hovered]:bg-accent data-[pressed]:scale-[0.97] data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring data-[disabled]:opacity-50";

const thenable = (value: unknown): value is PromiseLike<unknown> =>
  value != null && typeof (value as PromiseLike<unknown>).then === "function";

function Stage({
  name,
  reduce,
  onSize,
  className,
  children,
}: {
  name: string;
  reduce: boolean;
  onSize: (el: HTMLElement) => void;
  className?: string;
  children: ReactNode;
}) {
  const present = useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  const report = useRef(onSize);

  useLayoutEffect(() => {
    report.current = onSize;
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !present) return;
    const observer = new ResizeObserver(() => report.current(el));
    observer.observe(el);
    return () => observer.disconnect();
  }, [present]);

  return (
    <motion.div
      ref={ref}
      data-stage={name}
      inert={!present}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: reduce ? { duration: 0.12 } : { duration: 0.18, delay: 0.09, ease: EASE } }}
      exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
      className={cn(
        "col-start-1 row-start-1 flex h-full w-max items-center justify-self-center whitespace-nowrap",
        "group-data-[anchor=start]/pill:justify-self-start group-data-[anchor=end]/pill:justify-self-end",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

function Countdown({ duration, paused, onEnd }: { duration: number; paused: boolean; onEnd: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const run = useRef<Animation | null>(null);
  const end = useRef(onEnd);

  useLayoutEffect(() => {
    end.current = onEnd;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const a = el.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
      duration,
      easing: "linear",
      fill: "forwards",
    });
    a.onfinish = () => end.current();
    run.current = a;
    return () => {
      a.onfinish = null;
      a.cancel();
      run.current = null;
    };
  }, [duration]);

  useEffect(() => {
    const a = run.current;
    if (!a) return;
    if (paused) a.pause();
    else if (a.playState === "paused") a.play();
  }, [paused]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-full h-0.5 origin-left rounded-full bg-foreground/25 rtl:origin-right"
    />
  );
}

function DoneMark({ className, reduce }: { className: string; reduce: boolean }) {
  return (
    <motion.span
      aria-hidden="true"
      className={cn("grid shrink-0 place-items-center rounded-full bg-success text-success-foreground", className)}
      initial={reduce ? false : { scale: 0.55 }}
      animate={{ scale: 1 }}
      transition={FILL}
    >
      <svg viewBox="0 0 16 16" fill="none" className="size-[64%] overflow-visible">
        <motion.path
          d="M4.4 8.35 6.9 10.8 11.6 5.7"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={reduce ? { duration: 0 } : { duration: 0.26, delay: 0.14, ease: EASE }}
        />
      </svg>
    </motion.span>
  );
}

interface AskProps {
  size: InlineConfirmSize;
  tone: InlineConfirmTone;
  text: string;
  textKey: string;
  cancelLabel: string;
  confirmLabel: string;
  hold: number;
  timeout: number;
  working: boolean;
  paused: boolean;
  reduce: boolean;
  guard: boolean;
  attempt: number;
  onCancel: () => void;
  onCommit: () => void;
  onHeld: (held: boolean) => void;
  onShort: () => void;
  onGuard: (reason: MisclickReason) => void;
  onTimeout: () => void;
}

function Ask({
  size,
  tone,
  text,
  textKey,
  cancelLabel,
  confirmLabel,
  hold,
  timeout,
  working,
  paused,
  reduce,
  guard,
  attempt,
  onCancel,
  onCommit,
  onHeld,
  onShort,
  onGuard,
  onTimeout,
}: AskProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const fill = useMotionValue(0);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const holding = useRef(false);
  const committed = useRef(false);
  const s = sizes[size];
  const t = tones[tone];
  const holds = hold > 0;

  useMisclickGuard(confirmRef, { disabled: !guard, onGuard });

  useEffect(() => () => run.current?.stop(), []);

  useEffect(() => {
    if (attempt === 0) return;
    committed.current = false;
    run.current?.stop();
    run.current = animate(fill, 0, { duration: 0.2, ease: EASE });
  }, [attempt, fill]);

  const commit = () => {
    if (committed.current) return;
    committed.current = true;
    onCommit();
  };

  const start = (event: PressEvent) => {
    if (!holds || working || committed.current || event.pointerType === "virtual") return;
    holding.current = true;
    onHeld(true);
    run.current?.stop();
    const left = Math.max(0, 1 - fill.get());
    run.current = animate(fill, 1, {
      duration: (hold / 1000) * left,
      ease: "linear",
      onComplete: () => {
        if (holding.current) commit();
      },
    });
  };

  const end = () => {
    if (!holding.current) return;
    holding.current = false;
    onHeld(false);
    if (committed.current) return;
    run.current?.stop();
    run.current = animate(fill, 0, { duration: 0.2, ease: EASE });
    onShort();
  };

  const press = (event: PressEvent) => {
    if (working || committed.current) return;
    if (!holds || event.pointerType === "virtual") {
      fill.jump(holds ? 1 : 0);
      commit();
    }
  };

  const label = (
    <span className={cn("transition-opacity duration-150", working && !(holds && reduce) && "opacity-0")}>
      {confirmLabel}
    </span>
  );

  return (
    <>
      <span className="relative font-medium">
        <span key={textKey} className="block transition-opacity duration-150 ease-settle starting:opacity-0">
          {text}
        </span>
        {timeout > 0 && <Countdown key={attempt} duration={timeout} paused={paused} onEnd={onTimeout} />}
      </span>
      <span className="flex items-center gap-1" onContextMenu={holds ? (event) => event.preventDefault() : undefined}>
        <AriaButton data-autofocus="" isDisabled={working} onPress={onCancel} className={cn(ghost, s.inner)}>
          {cancelLabel}
        </AriaButton>
        <AriaButton
          ref={confirmRef}
          data-miyuki-inline-confirm-guard={guard ? "" : undefined}
          aria-disabled={working || undefined}
          render={(domProps) => <button {...domProps} aria-busy={working || undefined} />}
          onPressStart={start}
          onPressEnd={end}
          onPress={press}
          className={cn(
            ghost,
            "relative overflow-hidden [-webkit-touch-callout:none]",
            t.soft,
            s.inner,
            holds && "touch-none",
            holds && reduce && (size === "sm" ? "gap-1.5 ps-2" : size === "lg" ? "gap-2 ps-3.5" : "gap-1.5 ps-2.5"),
            working && "cursor-wait",
          )}
        >
          {holds && reduce && (
            <span className="relative grid size-3.5 place-items-center">
              {working ? (
                <Spinner size="xs" aria-hidden="true" role="presentation" className="text-current" />
              ) : (
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="size-full -rotate-90 rtl:scale-x-[-1]"
                >
                  <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeOpacity={0.3} strokeWidth={2} />
                  <motion.circle
                    cx="8"
                    cy="8"
                    r="6.25"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    style={{ pathLength: fill }}
                  />
                </svg>
              )}
            </span>
          )}
          {label}
          {holds && !reduce && (
            <motion.span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 flex items-center justify-center",
                "[clip-path:inset(0_calc((1-var(--miyuki-inline-confirm-fill))*100%)_0_0)] rtl:[clip-path:inset(0_0_0_calc((1-var(--miyuki-inline-confirm-fill))*100%))]",
                t.fill,
              )}
              style={{ [FILL_VAR]: fill } as unknown as CSSProperties}
            >
              {label}
            </motion.span>
          )}
          {working && !(holds && reduce) && (
            <span
              className={cn("absolute inset-0 grid place-items-center", holds && t.fill, holds && "bg-transparent")}
            >
              <Spinner size="sm" aria-hidden="true" role="presentation" className="text-current" />
            </span>
          )}
        </AriaButton>
      </span>
    </>
  );
}

export function InlineConfirm({
  label = "Delete project",
  icon,
  question = "Delete project?",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  holdHint,
  hold = 900,
  timeout = 6000,
  onConfirm,
  doneLabel = "Deleted",
  onUndo,
  undoLabel = "Undo",
  undoingLabel = "Restoring",
  undoWindow = 6000,
  onSettled,
  tone = "destructive",
  guard = true,
  size = "md",
  isDisabled = false,
  className,
  ref,
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...props
}: InlineConfirmProps) {
  const reduce = useReducedMotion() === true;
  const [stage, setStage] = useState<Stage>("rest");
  const [hint, setHint] = useState(0);
  const [held, setHeld] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [keyFocus, setKeyFocus] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState("");
  const root = useRef<HTMLDivElement | null>(null);
  const shownWidth = useRef(0);
  const resize = useRef<AnimationPlaybackControls | null>(null);
  const refocus = useRef(false);
  const previous = useRef<Stage>("rest");
  const run = useRef(0);
  const spoken = useRef(0);
  const s = sizes[size];
  const holds = hold > 0;
  const hintText = holdHint ?? `Hold to ${confirmLabel.toLowerCase()}`;
  const shownIcon = icon === undefined ? <Trash2 aria-hidden="true" /> : icon;

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      root.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const say = (text: string) => {
    spoken.current++;
    setNote(spoken.current % 2 ? text : `${text}\u00a0`);
  };

  const go = (next: Stage) => {
    const el = root.current;
    refocus.current = el?.contains(document.activeElement) ?? false;
    setStage(next);
    setHint(0);
    setHeld(false);
  };

  const fit = (content: HTMLElement) => {
    const el = root.current;
    if (!el) return;
    const next = content.offsetWidth + (el.offsetWidth - el.clientWidth);
    const before = shownWidth.current;
    shownWidth.current = next;
    if (before === 0 || Math.abs(next - before) < 0.5) return;
    const from = resize.current ? el.offsetWidth : before;
    resize.current?.stop();
    resize.current = null;
    el.style.width = `${from}px`;
    const a = el.getBoundingClientRect();
    el.style.width = `${next}px`;
    const b = el.getBoundingClientRect();
    const left = Math.abs(b.left - a.left);
    const right = Math.abs(b.right - a.right);
    if (left + right > 0.5) {
      const share = left / (left + right);
      const rtl = getComputedStyle(el).direction === "rtl";
      const fixed = share < 0.25 ? "left" : share > 0.75 ? "right" : null;
      el.dataset.anchor = fixed == null ? "center" : (fixed === "left") !== rtl ? "start" : "end";
    }
    if (reduce) return;
    el.style.width = `${from}px`;
    const controls = animate(el, { width: [`${from}px`, `${next}px`] }, SETTLE);
    resize.current = controls;
    controls.then(() => {
      if (resize.current === controls) resize.current = null;
    });
  };

  useEffect(
    () => () => {
      run.current = -1;
      resize.current?.stop();
    },
    [],
  );

  useEffect(() => {
    if (hint === 0) return;
    const id = window.setTimeout(() => setHint(0), 1800);
    return () => window.clearTimeout(id);
  }, [hint]);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = stage;
    if (from === stage) return;
    const el = root.current;
    if (!el) return;
    const move = stage === "asking" ? from === "rest" || refocus.current : stage !== "working" && refocus.current;
    if (!move) return;
    const key = stage === "working" ? "asking" : stage;
    const target = el.querySelector<HTMLElement>(`[data-stage="${key}"] [data-autofocus]`);
    if (target && !target.hasAttribute("disabled")) target.focus({ preventScroll: true });
    else el.focus({ preventScroll: true });
  }, [stage]);

  const ask = holds ? `${question} Hold ${confirmLabel} to confirm.` : question;

  const open = () => {
    if (isDisabled) return;
    go("asking");
    say(ask);
  };

  const cancel = () => {
    run.current++;
    go("rest");
  };

  const settle = () => {
    run.current++;
    go("rest");
    onSettled?.();
  };

  const finish = () => {
    go("done");
    say(onUndo && undoWindow > 0 ? `${doneLabel}. ${undoLabel} is available.` : `${doneLabel}.`);
  };

  const fail = () => {
    refocus.current = false;
    setStage("asking");
    setAttempt((n) => n + 1);
    say(ask);
  };

  const commit = () => {
    const id = ++run.current;
    let result: unknown;
    try {
      result = onConfirm?.();
    } catch (error) {
      fail();
      throw error;
    }
    if (!thenable(result)) {
      finish();
      return;
    }
    setStage("working");
    setHint(0);
    result.then(
      () => {
        if (run.current === id) finish();
      },
      () => {
        if (run.current === id) fail();
      },
    );
  };

  const undo = () => {
    const id = ++run.current;
    let result: unknown;
    try {
      result = onUndo?.();
    } catch (error) {
      go("done");
      throw error;
    }
    if (!thenable(result)) {
      go("rest");
      return;
    }
    go("undoing");
    say(`${undoingLabel}.`);
    result.then(
      () => {
        if (run.current === id) go("rest");
      },
      () => {
        if (run.current === id) finish();
      },
    );
  };

  useEffect(() => {
    if (stage !== "done" || undoWindow > 0) return;
    onSettled?.();
    const id = window.setTimeout(() => {
      run.current++;
      go("rest");
    }, 1600);
    return () => window.clearTimeout(id);
  }, [stage, undoWindow]);

  const paused = hovered || keyFocus || held || stage === "working";
  const offersUndo = onUndo != null && undoWindow > 0;

  return (
    <div
      {...props}
      ref={setRoot}
      tabIndex={-1}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Escape" && stage === "asking") {
          event.preventDefault();
          event.stopPropagation();
          cancel();
        }
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        setHovered(true);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        setHovered(false);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        setKeyFocus(event.target !== event.currentTarget && event.target.matches(":focus-visible"));
      }}
      onBlur={(event) => {
        onBlur?.(event);
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setKeyFocus(false);
      }}
      className={cn(
        "group/pill relative inline-flex max-w-none shrink-0 justify-center overflow-clip rounded-full border border-border-strong bg-card text-sm text-foreground shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        "transition-[scale,box-shadow,opacity] duration-150 ease-settle",
        "data-[anchor=start]:justify-start data-[anchor=end]:justify-end",
        "has-[[data-inline-confirm-rest][data-focus-visible]]:ring-[3px] has-[[data-inline-confirm-rest][data-focus-visible]]:ring-ring",
        s.pill,
        pressed && stage === "rest" && "scale-[0.98]",
        isDisabled && "opacity-50",
        className,
      )}
    >
      <style href="miyuki-inline-confirm" precedence="miyuki">
        {styles}
      </style>
      <div className="grid h-full w-max shrink-0">
        <AnimatePresence initial={false}>
          {stage === "rest" && (
            <Stage key="rest" name="rest" reduce={reduce} onSize={fit}>
              <AriaButton
                data-inline-confirm-rest=""
                data-autofocus=""
                isDisabled={isDisabled}
                onPress={open}
                onPressChange={setPressed}
                className={cn(
                  "flex h-full cursor-default items-center gap-2 rounded-full font-medium outline-none select-none",
                  "transition-colors duration-150 ease-settle data-[hovered]:bg-accent",
                  "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
                  shownIcon != null ? s.rest : s.plain,
                )}
              >
                {shownIcon}
                <span>{label}</span>
              </AriaButton>
            </Stage>
          )}
          {(stage === "asking" || stage === "working") && (
            <Stage key="asking" name="asking" reduce={reduce} onSize={fit} className={s.ask}>
              <Ask
                size={size}
                tone={tone}
                text={hint > 0 ? hintText : question}
                textKey={hint > 0 ? "hint" : "question"}
                cancelLabel={cancelLabel}
                confirmLabel={confirmLabel}
                hold={hold}
                timeout={timeout}
                working={stage === "working"}
                paused={paused}
                reduce={reduce}
                guard={guard}
                attempt={attempt}
                onCancel={cancel}
                onCommit={commit}
                onHeld={setHeld}
                onShort={() => {
                  setHint((n) => n + 1);
                  say(hintText);
                }}
                onGuard={(reason) => say(said[reason])}
                onTimeout={cancel}
              />
            </Stage>
          )}
          {stage === "done" && (
            <Stage
              key="done"
              name="done"
              reduce={reduce}
              onSize={fit}
              className={cn(s.done, !offersUndo && s.end, offersUndo && "pe-[3px]")}
            >
              <DoneMark className={s.mark} reduce={reduce} />
              <span className="relative font-medium">
                {doneLabel}
                {undoWindow > 0 && <Countdown duration={undoWindow} paused={paused} onEnd={settle} />}
              </span>
              {offersUndo && (
                <AriaButton data-autofocus="" onPress={undo} className={cn(ghost, s.inner, "ms-0.5")}>
                  {undoLabel}
                </AriaButton>
              )}
            </Stage>
          )}
          {stage === "undoing" && (
            <Stage key="undoing" name="undoing" reduce={reduce} onSize={fit} className={cn("gap-2", s.rest)}>
              <Spinner size="sm" aria-hidden="true" role="presentation" className="text-muted-foreground" />
              <span className="font-medium">{undoingLabel}</span>
            </Stage>
          )}
        </AnimatePresence>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {note}
      </span>
    </div>
  );
}

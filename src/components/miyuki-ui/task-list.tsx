"use client";

import { motion, type Transition, useReducedMotion } from "motion/react";
import {
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CheckboxButton, CheckboxField, Text } from "react-aria-components";
import { cn } from "@/lib/utils";

export interface TaskListTask {
  id: string;
  label: ReactNode;
  done: boolean;
  note?: ReactNode;
}

export interface TaskListProps extends Omit<ComponentProps<"div">, "onChange" | "children"> {
  tasks?: TaskListTask[];
  defaultTasks?: TaskListTask[];
  onChange?: (tasks: TaskListTask[]) => void;
  sortDone?: boolean;
  showProgress?: boolean;
  progressLabel?: (done: number, total: number) => ReactNode;
}

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const FILL: Transition = { type: "spring", stiffness: 500, damping: 30 };
const FLOOD: Transition = { type: "spring", stiffness: 500, damping: 30, mass: 0.6 };
const DRAW: Transition = { duration: 0.14, ease: [0.33, 0, 0.2, 1], delay: 0.1 };
const OFF: Transition = { duration: 0.1, ease: "easeOut" };
const FADE: Transition = { duration: 0.12, ease: "easeOut" };
const SINK = 350;
const EMPTY: TaskListTask[] = [];

const defaultProgress = (done: number, total: number) =>
  total > 0 && done === total ? `All ${total} done` : `${done} of ${total} done`;

function pileStart(order: string[], done: Map<string, boolean>) {
  let i = order.length;
  while (i > 0 && done.get(order[i - 1])) i--;
  return i;
}

function reconcile(order: string[], list: TaskListTask[], sortDone: boolean) {
  const ids = new Set(list.map((t) => t.id));
  const kept = order.filter((id) => ids.has(id));
  const seen = new Set(kept);
  const fresh = list.filter((t) => !seen.has(t.id));
  if (fresh.length === 0) return kept.length === order.length ? order : kept;
  const done = new Map(list.map((t) => [t.id, t.done]));
  const out = [...kept];
  for (const t of fresh) {
    if (sortDone && !t.done) out.splice(pileStart(out, done), 0, t.id);
    else out.push(t.id);
  }
  return out;
}

function firstOrder(list: TaskListTask[], sortDone: boolean) {
  if (!sortDone) return list.map((t) => t.id);
  return [...list.filter((t) => !t.done), ...list.filter((t) => t.done)].map((t) => t.id);
}

function Box({
  checked,
  hovered,
  pressed,
  focused,
}: {
  checked: boolean;
  hovered: boolean;
  pressed: boolean;
  focused: boolean;
}) {
  const reduce = useReducedMotion();
  const water = checked
    ? {
        scaleY: 1,
        opacity: 1,
        transition: reduce ? { scaleY: { duration: 0 }, opacity: FADE } : { scaleY: FLOOD, opacity: { duration: 0 } },
      }
    : {
        scaleY: reduce ? 1 : 0,
        opacity: 0,
        transition: { opacity: OFF, scaleY: { duration: 0, delay: OFF.duration } },
      };
  const mark = checked
    ? {
        pathLength: 1,
        opacity: 1,
        transition: reduce
          ? { pathLength: { duration: 0 }, opacity: FADE }
          : { pathLength: DRAW, opacity: { duration: 0.01, delay: 0.1 } },
      }
    : {
        pathLength: reduce ? 1 : 0,
        opacity: 0,
        transition: { opacity: OFF, pathLength: { duration: 0, delay: OFF.duration } },
      };
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative mt-px inline-block size-[18px] shrink-0 rounded-sm border bg-card shadow-xs",
        "transition-[border-color,box-shadow,scale] duration-200 ease-settle",
        hovered && !checked ? "border-border-strong" : "border-input",
        focused && "ring-[3px] ring-ring",
        pressed && "scale-[0.92]",
      )}
    >
      <span className="absolute -inset-px overflow-hidden rounded-sm">
        <motion.span className="absolute inset-0 origin-bottom bg-brand" initial={false} animate={water} />
      </span>
      <svg viewBox="0 0 18 18" fill="none" className="absolute -inset-px size-[calc(100%+2px)] text-brand-foreground">
        <motion.path
          d="M5 9.4 7.7 12 13 6.3"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={mark}
        />
      </svg>
    </span>
  );
}

export function TaskList({
  tasks,
  defaultTasks,
  onChange,
  sortDone = true,
  showProgress = true,
  progressLabel = defaultProgress,
  className,
  "aria-label": ariaLabel = "Tasks",
  ...props
}: TaskListProps) {
  const reduce = useReducedMotion() === true;
  const [own, setOwn] = useState(defaultTasks ?? EMPTY);
  const list = tasks ?? own;
  const [order, setOrder] = useState(() => firstOrder(list, sortDone));
  const [moving, setMoving] = useState<ReadonlySet<string>>(() => new Set());
  const listRef = useRef<HTMLUListElement>(null);
  const latest = useRef(list);
  const sorting = useRef(sortDone);
  const seen = useRef<Map<string, boolean> | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const refocus = useRef<HTMLElement | null>(null);
  const placed = useRef<string[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);

  const shown = reconcile(order, list, sortDone);
  const byId = new Map(list.map((t) => [t.id, t]));
  const total = list.length;
  const finished = list.filter((t) => t.done).length;

  useEffect(() => {
    latest.current = list;
    sorting.current = sortDone;
    placed.current = shown;
  });

  useEffect(() => {
    const before = seen.current;
    const now = new Map(list.map((t) => [t.id, t.done]));
    seen.current = now;
    if (!before || !sortDone) return;
    for (const [id, done] of now) {
      if (!before.has(id) || before.get(id) === done) continue;
      clearTimeout(timers.current.get(id));
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          if (!sorting.current) return;
          const current = latest.current;
          if (!current.some((t) => t.id === id)) return;
          const rest = placed.current.filter((x) => x !== id);
          const at = pileStart(rest, new Map(current.map((t) => [t.id, t.done])));
          const next = [...rest.slice(0, at), id, ...rest.slice(at)];
          if (next.join("\u0000") === placed.current.join("\u0000")) return;
          const active = document.activeElement;
          refocus.current = active instanceof HTMLElement && listRef.current?.contains(active) ? active : null;
          setOrder(next);
          setHover(null);
          setMoving((m) => new Set(m).add(id));
          setTimeout(() => settled(id), 900);
        }, SINK),
      );
    }
  }, [list, sortDone]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending.values()) clearTimeout(t);
      pending.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const el = refocus.current;
    refocus.current = null;
    if (el?.isConnected && document.activeElement !== el) el.focus({ preventScroll: true });
  }, [order]);

  useEffect(() => {
    if (!reduce || moving.size === 0) return;
    setMoving(new Set());
  }, [reduce, moving]);

  const busy = moving.size > 0;
  useEffect(() => {
    const p = pointer.current;
    const el = listRef.current;
    if (busy || !p || !el) return;
    const hit = document.elementFromPoint(p.x, p.y)?.closest<HTMLElement>("[data-task]");
    setHover(hit && el.contains(hit) ? (hit.dataset.task ?? null) : null);
  }, [busy]);

  const track = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType === "touch") return;
    pointer.current = { x: event.clientX, y: event.clientY };
    const hit = (event.target as Element).closest<HTMLElement>("[data-task]");
    const id = hit?.dataset.task ?? null;
    setHover((h) => (h === id ? h : id));
  };

  const toggle = (id: string, done: boolean) => {
    const next = list.map((t) => (t.id === id ? { ...t, done } : t));
    if (tasks === undefined) setOwn(next);
    onChange?.(next);
  };

  const settled = (id: string) =>
    setMoving((m) => {
      if (!m.has(id)) return m;
      const next = new Set(m);
      next.delete(id);
      return next;
    });

  return (
    <div {...props} className={cn("flex w-full flex-col", className)}>
      {showProgress && (
        <div className="mb-2 flex flex-col gap-2 px-2">
          <p aria-live="polite" className="text-[13px] leading-5 text-muted-foreground tabular-nums">
            {progressLabel(finished, total)}
          </p>
          <div className="h-0.5 overflow-hidden rounded-full bg-foreground/10">
            <motion.div
              className="h-full origin-left rounded-full bg-brand rtl:origin-right"
              initial={false}
              animate={{ scaleX: total > 0 ? finished / total : 0 }}
              transition={reduce ? { duration: 0 } : FILL}
            />
          </div>
        </div>
      )}
      <ul
        ref={listRef}
        aria-label={ariaLabel}
        onPointerMove={track}
        onPointerLeave={() => {
          pointer.current = null;
          setHover(null);
        }}
        className="flex flex-col"
      >
        {shown.map((id) => {
          const task = byId.get(id);
          if (!task) return null;
          const lifted = moving.has(id);
          return (
            <motion.li
              key={id}
              data-task={id}
              layout={reduce ? false : "position"}
              transition={SETTLE}
              onLayoutAnimationComplete={() => settled(id)}
              className={cn(
                "relative rounded-lg transition-[background-color,box-shadow] duration-150",
                lifted && "z-10 bg-[var(--miyuki-task-list-surface,var(--card))] shadow-sm",
              )}
            >
              <CheckboxField
                isSelected={task.done}
                onChange={(done) => toggle(id, done)}
                className={cn(
                  "flex flex-col gap-0.5 rounded-lg px-2 py-2 transition-colors duration-150",
                  hover === id && "bg-accent/60",
                )}
              >
                <CheckboxButton className="group/task flex w-full items-start gap-3 text-sm leading-5 outline-none select-none data-[disabled]:cursor-not-allowed">
                  {({ isSelected, isPressed, isFocusVisible }) => (
                    <>
                      <Box checked={isSelected} hovered={hover === id} pressed={isPressed} focused={isFocusVisible} />
                      <span
                        className={cn(
                          "min-w-0 transition-colors duration-200 ease-settle",
                          isSelected ? "text-muted-foreground" : "text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_58%] bg-no-repeat rtl:bg-[position:100%_58%]",
                            "transition-[background-size] duration-[220ms] ease-[cubic-bezier(0.33,0,0.2,1)] motion-reduce:transition-none",
                          )}
                          style={{ backgroundSize: `${isSelected ? 100 : 0}% 1.5px` }}
                        >
                          {task.label}
                        </span>
                      </span>
                    </>
                  )}
                </CheckboxButton>
                {task.note != null && (
                  <Text slot="description" className="ps-[30px] text-[13px] leading-5 text-muted-foreground">
                    {task.note}
                  </Text>
                )}
              </CheckboxField>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

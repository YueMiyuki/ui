"use client";

import { ChevronDown, ListChecks } from "lucide-react";
import {
  AnimatePresence,
  type AnimationPlaybackControls,
  animate,
  motion,
  type Transition,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/miyuki-ui/button";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { MorphPath } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";

export type AgentTaskStatus = "pending" | "running" | "done" | "approval" | "failed" | "skipped";

export interface AgentTask {
  id: string;
  title: ReactNode;
  status: AgentTaskStatus;
  detail?: ReactNode;
}

export interface AgentTasksLabels {
  approve: string;
  deny: string;
  retry: string;
  skip: string;
  show: string;
  hide: string;
  list: string;
  status: Record<AgentTaskStatus, string>;
  count: (done: number, total: number) => string;
  skipped: (count: number) => string;
}

export interface AgentTasksProps extends Omit<ComponentProps<"section">, "children"> {
  tasks: AgentTask[];
  summary?: ReactNode;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onApprove?: (id: string) => void;
  onDeny?: (id: string) => void;
  onRetry?: (id: string) => void;
  onSkip?: (id: string) => void;
  labels?: Partial<Omit<AgentTasksLabels, "status">> & { status?: Partial<Record<AgentTaskStatus, string>> };
}

const SETTLE: Transition = { type: "spring", stiffness: 420, damping: 34 };
const FILL: Transition = { type: "spring", stiffness: 500, damping: 30 };
const EASE = [0.22, 1, 0.36, 1] as const;

const defaults: AgentTasksLabels = {
  approve: "Approve",
  deny: "Deny",
  retry: "Try again",
  skip: "Skip",
  show: "Show tasks",
  hide: "Hide tasks",
  list: "Tasks",
  status: {
    pending: "not started",
    running: "in progress",
    done: "done",
    approval: "waiting for your approval",
    failed: "failed",
    skipped: "skipped",
  },
  count: (done, total) => `${done} of ${total} done`,
  skipped: (count) => `${count} skipped`,
};

const keyframes = `
@keyframes miyuki-agent-tasks-march { to { stroke-dashoffset: 0.25; } }
@keyframes miyuki-agent-tasks-shine { from { background-position: 100% 0; } to { background-position: 0% 0; } }
`;

const band: CSSProperties = {
  backgroundImage:
    "linear-gradient(90deg, var(--muted-foreground) 38%, var(--foreground) 47%, var(--foreground) 53%, var(--muted-foreground) 62%)",
  backgroundSize: "300% 100%",
};

type Point = readonly [number, number];

const at = (p: Point) => `${Math.round(p[0] * 1000) / 1000} ${Math.round(p[1] * 1000) / 1000}`;
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const half = (p: Point[]) =>
  `M${at(p[0])}L${at(p[1])}C${at(p[2])} ${at(p[3])} ${at(p[4])}L${at(p[5])}C${at(p[6])} ${at(p[7])} ${at(p[8])}L${at(p[9])}`;
const line = (from: Point, to: Point) => half([from, from, from, from, from, to, to, to, to, to]);

const K = 3.5 * 0.5523;
const square = [
  half([
    [8, 2],
    [5.5, 2],
    [5.5 - K, 2],
    [2, 5.5 - K],
    [2, 5.5],
    [2, 10.5],
    [2, 10.5 + K],
    [5.5 - K, 14],
    [5.5, 14],
    [8, 14],
  ]),
  half([
    [8, 14],
    [10.5, 14],
    [10.5 + K, 14],
    [14, 10.5 + K],
    [14, 10.5],
    [14, 5.5],
    [14, 5.5 - K],
    [10.5 + K, 2],
    [10.5, 2],
    [8, 2],
  ]),
];
const pause = [line([5.75, 4], [5.75, 12]), line([10.25, 12], [10.25, 4])];
const alert = [line([8, 3.5], [8, 9]), line([8, 12.5], [8, 12.5])];
const T1: Point = [3.5, 4];
const T2: Point = [9.5, 8];
const T3: Point = [3.5, 12];
const skip = [
  half([T2, mix(T2, T1, 0.5), mix(T2, T1, 0.8), T1, T1, T3, T3, mix(T3, T2, 0.2), mix(T3, T2, 0.5), T2]),
  line([12.5, 12], [12.5, 4]),
];

const shapes: Record<AgentTaskStatus, string[]> = {
  pending: square,
  running: square,
  done: square,
  approval: pause,
  failed: alert,
  skipped: skip,
};

const colour: Record<AgentTaskStatus, string> = {
  pending: "text-border-strong",
  running: "text-brand",
  done: "text-success",
  approval: "text-warning",
  failed: "text-destructive",
  skipped: "text-brand",
};

const tint: Record<AgentTaskStatus, string> = {
  pending: "",
  running: "bg-accent",
  done: "",
  approval: "bg-warning-soft",
  failed: "bg-destructive-soft",
  skipped: "",
};

const note: Record<AgentTaskStatus, string> = {
  pending: "text-muted-foreground",
  running: "text-muted-foreground",
  done: "text-muted-foreground",
  approval: "text-warning-strong",
  failed: "text-destructive-strong",
  skipped: "text-muted-foreground",
};

function StatusMark({ status }: { status: AgentTaskStatus }) {
  const reduce = useReducedMotion();
  const clip = useId();
  const done = status === "done";
  const running = status === "running";
  const bold = status === "approval" || status === "failed";
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0 overflow-visible transition-colors duration-200 ease-settle", colour[status])}
    >
      <defs>
        <clipPath id={clip}>
          <rect x="2" y="2" width="12" height="12" rx="3.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <motion.rect
          x="1"
          y="1"
          width="14"
          height="14"
          className="fill-success"
          style={{ originY: 1, transformBox: "view-box" }}
          initial={false}
          animate={{ scaleY: done ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : done ? { ...FILL, delay: 0.08 } : { duration: 0.12 }}
        />
      </g>
      {shapes[status].map((d, i) => (
        <MorphPath
          key={i}
          d={d}
          pathLength={1}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn(
            "transition-[stroke-width,stroke-dasharray] duration-200 ease-settle",
            running && "motion-safe:animate-[miyuki-agent-tasks-march_1.6s_linear_infinite]",
          )}
          style={{ strokeWidth: bold ? 2 : 1.5, strokeDasharray: running ? "0.09 0.16" : "0.25 0" }}
        />
      ))}
      <motion.path
        d="M5.2 8.3 7.2 10.3 10.9 6.2"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-success-foreground"
        initial={false}
        animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={
          reduce
            ? { duration: 0 }
            : done
              ? { pathLength: { duration: 0.24, delay: 0.2, ease: EASE }, opacity: { duration: 0, delay: 0.2 } }
              : { duration: 0.1 }
        }
      />
    </svg>
  );
}

function Grow({ reduce, className, children }: { reduce: boolean; className?: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const run = useRef<AnimationPlaybackControls | null>(null);

  useLayoutEffect(() => {
    const box = outer.current;
    const el = inner.current;
    if (!box || !el) return;
    const observer = new ResizeObserver(() => {
      const next = el.offsetHeight;
      const before = last.current;
      last.current = next;
      if (before === 0 || Math.abs(next - before) < 0.5) return;
      const from = run.current ? box.offsetHeight : before;
      run.current?.stop();
      run.current = null;
      if (reduce) {
        box.style.height = "";
        return;
      }
      box.style.height = `${from}px`;
      const controls = animate(box, { height: [`${from}px`, `${next}px`] }, SETTLE);
      run.current = controls;
      controls.then(() => {
        if (run.current !== controls) return;
        run.current = null;
        box.style.height = "";
      });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      run.current?.stop();
      run.current = null;
    };
  }, [reduce]);

  return (
    <div ref={outer} className={cn("overflow-clip", className)}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

function Actions({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <motion.div
      inert={!present}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.18, delay: 0.08, ease: EASE } }}
      exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
      className="flex flex-wrap gap-2 pt-2.5 pb-0.5"
    >
      {children}
    </motion.div>
  );
}

interface RowProps {
  task: AgentTask;
  labels: AgentTasksLabels;
  reduce: boolean;
  onApprove?: (id: string) => void;
  onDeny?: (id: string) => void;
  onRetry?: (id: string) => void;
  onSkip?: (id: string) => void;
}

function Row({ task, labels, reduce, onApprove, onDeny, onRetry, onSkip }: RowProps) {
  const { id, title, status, detail } = task;
  const ref = useRef<HTMLLIElement>(null);
  const refocus = useRef(false);
  const running = status === "running";
  const done = status === "done";
  const asks = status === "approval" && (onApprove != null || onDeny != null);
  const fails = status === "failed" && (onRetry != null || onSkip != null);

  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    ref.current?.focus({ preventScroll: true });
  }, [status]);

  const act = (handler: ((id: string) => void) | undefined) => () => {
    refocus.current = true;
    handler?.(id);
  };

  const named = (text: string) => (
    <>
      {text}
      <span className="sr-only">: {title}</span>
    </>
  );

  return (
    <li
      ref={ref}
      tabIndex={-1}
      data-agent-task={id}
      className="rounded-lg outline-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring focus-visible:outline-solid"
    >
      <Grow reduce={reduce} className={cn("rounded-lg transition-colors duration-200 ease-settle", tint[status])}>
        <div className="flex gap-3 px-2.5 py-2">
          <span className="flex h-5 shrink-0 items-center">
            <StatusMark status={status} />
          </span>
          <div className="relative min-w-0 flex-1">
            <p className="text-sm leading-5">
              <span
                data-agent-task-title=""
                className={cn(
                  "transition-colors duration-200 ease-settle",
                  done || status === "skipped" ? "text-muted-foreground" : "text-foreground",
                  running &&
                    "bg-clip-text text-transparent motion-safe:animate-[miyuki-agent-tasks-shine_2.6s_cubic-bezier(0.45,0.05,0.25,1)_infinite] motion-reduce:bg-none motion-reduce:text-foreground",
                )}
                style={running ? band : undefined}
              >
                <span
                  className={cn(
                    "bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_58%] bg-no-repeat box-decoration-clone rtl:bg-[position:100%_58%]",
                    "transition-[background-size] duration-[220ms] ease-[cubic-bezier(0.33,0,0.2,1)] motion-reduce:transition-none",
                  )}
                  style={{ backgroundSize: `${done ? 100 : 0}% 1.5px` }}
                >
                  {title}
                </span>
              </span>
              <span className="sr-only">, {labels.status[status]}</span>
            </p>
            {detail != null && (
              <p
                key={status}
                className={cn(
                  "text-[13px] leading-5 transition-opacity duration-200 ease-settle starting:opacity-0",
                  note[status],
                )}
              >
                {detail}
              </p>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              {asks && (
                <Actions key="approval">
                  {onApprove && (
                    <Button size="sm" onPress={act(onApprove)}>
                      {named(labels.approve)}
                    </Button>
                  )}
                  {onDeny && (
                    <Button size="sm" variant="soft" onPress={act(onDeny)}>
                      {named(labels.deny)}
                    </Button>
                  )}
                </Actions>
              )}
              {fails && (
                <Actions key="failed">
                  {onRetry && (
                    <Button size="sm" onPress={act(onRetry)}>
                      {named(labels.retry)}
                    </Button>
                  )}
                  {onSkip && (
                    <Button size="sm" variant="soft" onPress={act(onSkip)}>
                      {named(labels.skip)}
                    </Button>
                  )}
                </Actions>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Grow>
    </li>
  );
}

export function AgentTasks({
  tasks,
  summary,
  defaultExpanded = true,
  expanded,
  onExpandedChange,
  onApprove,
  onDeny,
  onRetry,
  onSkip,
  labels: given,
  className,
  ...props
}: AgentTasksProps) {
  const reduce = useReducedMotion() === true;
  const panel = useId();
  const root = useRef<HTMLElement>(null);
  const [own, setOwn] = useState(defaultExpanded);
  const [said, setSaid] = useState("");
  const seen = useRef<Map<string, AgentTaskStatus> | null>(null);
  const spoken = useRef(0);
  const open = expanded ?? own;
  const labels: AgentTasksLabels = { ...defaults, ...given, status: { ...defaults.status, ...given?.status } };

  const total = tasks.length;
  const finished = tasks.filter((t) => t.status === "done").length;
  const passed = tasks.filter((t) => t.status === "skipped").length;
  const count =
    passed > 0 ? `${labels.count(finished, total)} · ${labels.skipped(passed)}` : labels.count(finished, total);

  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(tasks.map((t) => [t.id, t.status]));
    if (!before) return;
    const lines: string[] = [];
    for (const t of tasks) {
      const was = before.get(t.id);
      if (was === undefined || was === t.status) continue;
      const name =
        root.current?.querySelector(`[data-agent-task="${CSS.escape(t.id)}"] [data-agent-task-title]`)?.textContent ??
        (typeof t.title === "string" ? t.title : "");
      lines.push(name ? `${name}: ${labels.status[t.status]}.` : `${labels.status[t.status]}.`);
    }
    if (lines.length === 0) return;
    spoken.current++;
    const text = lines.join(" ");
    setSaid(spoken.current % 2 ? text : `${text}\u00a0`);
  });

  function toggle() {
    const next = !open;
    if (expanded === undefined) setOwn(next);
    onExpandedChange?.(next);
  }

  return (
    <section
      {...props}
      ref={root}
      className={cn("w-full rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-sm", className)}
    >
      <style href="miyuki-agent-tasks" precedence="miyuki">
        {keyframes}
      </style>
      <header className="flex h-8 items-center gap-3 ps-2.5">
        <ListChecks aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground tabular-nums">{summary ?? count}</p>
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={open ? labels.hide : labels.show}
          aria-expanded={open}
          aria-controls={panel}
          onPress={toggle}
          className="rounded-md text-muted-foreground data-[hovered]:text-foreground"
        >
          <ChevronDown
            className={cn(
              "transition-transform duration-200 ease-settle motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </IconButton>
      </header>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="tasks"
            id={panel}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{
              height: 0,
              opacity: 0,
              transition: reduce
                ? { duration: 0.12 }
                : { height: { duration: 0.2, ease: [0.4, 0, 1, 1] }, opacity: { duration: 0.12 } },
            }}
            transition={reduce ? { duration: 0.12 } : { height: SETTLE, opacity: { duration: 0.2, delay: 0.05 } }}
            className="overflow-clip"
          >
            <ol aria-label={labels.list} className="flex flex-col gap-0.5 pt-1">
              {tasks.map((task) => (
                <Row
                  key={task.id}
                  task={task}
                  labels={labels}
                  reduce={reduce}
                  onApprove={onApprove}
                  onDeny={onDeny}
                  onRetry={onRetry}
                  onSkip={onSkip}
                />
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
      <span role="status" aria-live="polite" className="sr-only">
        {said}
      </span>
    </section>
  );
}

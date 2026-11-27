"use client";

import { animate, motion, useReducedMotion } from "motion/react";
import { type ComponentProps, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface ThreadMessage {
  id: string;
  from: "me" | "them";
  text: ReactNode;
  status?: ReactNode;
}

export interface MessageThreadProps extends Omit<ComponentProps<"div">, "children"> {
  messages: ThreadMessage[];
  typing?: boolean;
  typingLabel?: string;
  children?: ReactNode;
}

type Entrance = "none" | "lift" | "pop";

interface Row {
  key: string;
  message: ThreadMessage | null;
  from: "me" | "them";
  first: boolean;
  last: boolean;
  enter: Entrance;
  showStatus: boolean;
}

interface Track {
  ids: string;
  known: ReadonlySet<string>;
  typing: boolean;
  keys: ReadonlyMap<string, string>;
  enter: ReadonlyMap<string, Entrance>;
  typingKey: string;
  count: number;
}

const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const SWELL = { type: "spring", visualDuration: 0.26, bounce: 0.08 } as const;
const BIG = 18;
const SMALL = 6;

const keyOf = (messages: ThreadMessage[]) => messages.map((m) => m.id).join("\u0000");

function startTrack(messages: ThreadMessage[], typing: boolean): Track {
  return {
    ids: keyOf(messages),
    known: new Set(messages.map((m) => m.id)),
    typing,
    keys: new Map(messages.map((m) => [m.id, `m-${m.id}`])),
    enter: new Map(),
    typingKey: "typing-0",
    count: 0,
  };
}

function advance(track: Track, messages: ThreadMessage[], typing: boolean): Track {
  const keys = new Map(track.keys);
  const enter = new Map(track.enter);
  let typingKey = track.typingKey;
  let count = track.count;
  let handed = false;
  for (const m of messages) {
    if (keys.has(m.id)) continue;
    if (!handed && track.typing && m.from === "them") {
      keys.set(m.id, typingKey);
      handed = true;
      count++;
      typingKey = `typing-${count}`;
    } else {
      keys.set(m.id, `m-${m.id}`);
      enter.set(m.id, m.from === "me" ? "lift" : "pop");
    }
  }
  const ids = new Set(messages.map((m) => m.id));
  for (const id of keys.keys()) if (!ids.has(id)) keys.delete(id);
  for (const id of enter.keys()) if (!ids.has(id)) enter.delete(id);
  return { ids: keyOf(messages), known: ids, typing, keys, enter, typingKey, count };
}

function corners(from: "me" | "them", first: boolean, last: boolean) {
  const top = first ? BIG : SMALL;
  const bottom = last ? BIG : SMALL;
  return from === "me"
    ? { borderStartStartRadius: BIG, borderEndStartRadius: BIG, borderStartEndRadius: top, borderEndEndRadius: bottom }
    : { borderStartEndRadius: BIG, borderEndEndRadius: BIG, borderStartStartRadius: top, borderEndStartRadius: bottom };
}

function Dots({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex h-5 items-center gap-1", className)}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-[miyuki-message-bubbles-rise_1.2s_ease-in-out_infinite] group-data-[offscreen]/thread:[animation-play-state:paused]"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function Bubble({
  row,
  footer,
  reduce,
  typingLabel,
}: {
  row: Row;
  footer: () => HTMLElement | null;
  reduce: boolean;
  typingLabel: string;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLSpanElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const lastSize = useRef<{ w: number; h: number } | null>(null);
  const wasTyping = useRef(row.message === null);
  const [fading, setFading] = useState(false);
  const mine = row.from === "me";
  const typing = row.message === null;
  const radius = corners(row.from, row.first, row.last);
  const mount = useRef({ typing, mine, enter: row.enter, reduce, footer });

  useLayoutEffect(() => {
    const shell = shellRef.current;
    const bg = bgRef.current;
    const body = bodyRef.current;
    if (!shell || !bg || !body) return;
    const { typing, mine, enter, reduce, footer } = mount.current;
    const stops: { stop: () => void }[] = [];
    if (typing) {
      lastSize.current = { w: shell.offsetWidth, h: shell.offsetHeight };
      if (reduce) {
        stops.push(animate(shell, { opacity: [0, 1] }, { duration: 0.15 }));
      } else {
        shell.style.transformOrigin = "bottom left";
        stops.push(animate(shell, { opacity: [0, 1], scale: [0.6, 1] }, SETTLE));
      }
    } else if (enter === "lift" && !reduce) {
      const foot = footer();
      const rowWidth = shell.parentElement?.offsetWidth ?? 0;
      const w = shell.offsetWidth;
      const from = foot ? Math.min(Math.max(foot.offsetWidth, w), rowWidth || foot.offsetWidth) : w;
      const rise = (shell.parentElement?.offsetHeight ?? shell.offsetHeight) + 10;
      shell.style.transformOrigin = "bottom right";
      stops.push(animate(shell, { scale: [0.9, 1], y: [rise, 0] }, SETTLE));
      if (from > w + 1) {
        const shift = from - w;
        const dir = getComputedStyle(shell).direction === "rtl" ? 1 : -1;
        stops.push(
          animate(bg, { width: [`${from}px`, `${w}px`] }, { ...SETTLE, onComplete: () => (bg.style.width = "") }),
        );
        stops.push(animate(body, { x: [dir * shift, 0] }, SETTLE));
      }
    } else if (enter === "pop" || enter === "lift") {
      shell.style.transformOrigin = mine ? "bottom right" : "bottom left";
      stops.push(
        reduce
          ? animate(shell, { opacity: [0, 1] }, { duration: 0.15 })
          : animate(shell, { opacity: [0, 1], scale: [0.9, 1] }, SETTLE),
      );
    }
    return () => {
      for (const s of stops) s.stop();
    };
  }, []);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    const body = bodyRef.current;
    if (!shell || !body || typing || !wasTyping.current) return;
    wasTyping.current = false;
    const start = lastSize.current;
    if (!start) return;
    setFading(true);
    const w = shell.offsetWidth;
    const h = shell.offsetHeight;
    const text = body.offsetWidth;
    if (reduce) {
      const run = animate(body, { opacity: [0, 1] }, { duration: 0.15 });
      return () => run.stop();
    }
    shell.style.overflow = "clip";
    body.style.width = `${text}px`;
    const clear = () => {
      shell.style.width = "";
      shell.style.height = "";
      shell.style.overflow = "";
      body.style.width = "";
    };
    const grow = animate(
      shell,
      { width: [`${start.w}px`, `${w}px`], height: [`${start.h}px`, `${h}px`] },
      { ...SWELL, onComplete: clear },
    );
    body.style.opacity = "0";
    const show = animate(body, { opacity: [0, 1] }, { duration: 0.13, delay: 0.13, ease: "easeOut" });
    return () => {
      grow.stop();
      show.stop();
      clear();
      body.style.opacity = "";
    };
  }, [typing, reduce]);

  useEffect(() => {
    if (!fading) return;
    const t = setTimeout(() => setFading(false), 160);
    return () => clearTimeout(t);
  }, [fading]);

  useLayoutEffect(() => {
    const status = statusRef.current;
    if (!status || !row.showStatus) return;
    status.style.opacity = "0";
    const run = animate(
      status,
      { opacity: [0, 1] },
      { duration: 0.2, delay: row.enter === "lift" && !reduce ? 0.32 : 0, ease: "easeOut" },
    );
    return () => run.stop();
  }, [row.showStatus, row.enter, reduce]);

  return (
    <motion.div
      layout={reduce ? false : "position"}
      transition={SETTLE}
      className={cn("flex flex-col", mine ? "items-end" : "items-start", row.first ? "mt-2.5 first:mt-0" : "mt-0.5")}
    >
      <div ref={shellRef} className="relative max-w-[78%] min-w-0" style={radius}>
        <span
          ref={bgRef}
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 w-full transition-[border-radius] duration-200 ease-settle",
            mine ? "end-0 bg-brand" : "start-0 bg-muted",
          )}
          style={radius}
        />
        <div
          ref={bodyRef}
          className={cn(
            "relative px-3.5 py-2 text-sm leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap",
            mine ? "text-brand-foreground" : "text-foreground",
          )}
        >
          {typing ? (
            <>
              <Dots />
              <span className="sr-only">{typingLabel}</span>
            </>
          ) : (
            row.message?.text
          )}
        </div>
        {fading && (
          <Dots className="absolute start-3.5 top-2 animate-[miyuki-message-bubbles-fade_150ms_ease-out_forwards]" />
        )}
      </div>
      {row.showStatus && row.message?.status != null && (
        <p ref={statusRef} className="mt-1 px-1 text-xs text-muted-foreground">
          {row.message.status}
        </p>
      )}
    </motion.div>
  );
}

export function MessageThread({
  messages,
  typing = false,
  typingLabel = "Typing",
  className,
  children,
  "aria-label": ariaLabel = "Messages",
  ...props
}: MessageThreadProps) {
  const reduce = useReducedMotion() === true;
  const [track, setTrack] = useState(() => startTrack(messages, typing));
  const scrollRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  let current = track;
  if (track.ids !== keyOf(messages) || track.typing !== typing) {
    current = advance(track, messages, typing);
    setTrack(current);
  }

  let lastMine = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].from === "me") {
      lastMine = i;
      break;
    }
  }

  const items: { key: string; message: ThreadMessage | null; from: "me" | "them" }[] = messages.map((m) => ({
    key: current.keys.get(m.id) ?? `m-${m.id}`,
    message: m,
    from: m.from,
  }));
  if (typing) items.push({ key: current.typingKey, message: null, from: "them" });

  const rows: Row[] = items.map((item, i) => ({
    ...item,
    first: i === 0 || items[i - 1].from !== item.from,
    last: i === items.length - 1 || items[i + 1].from !== item.from,
    enter: item.message ? (current.enter.get(item.message.id) ?? "none") : "none",
    showStatus: item.message != null && i === lastMine && item.message.status != null,
  }));

  const ids = current.ids;
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || ids === "" || Math.abs(scroller.scrollTop) < 2) return;
    scroller.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, [ids, reduce]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) delete root.dataset.offscreen;
      else root.dataset.offscreen = "";
    });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  const footer = () => {
    const foot = footRef.current;
    return (foot?.firstElementChild as HTMLElement | null) ?? foot;
  };

  return (
    <div {...props} ref={rootRef} className={cn("group/thread flex min-h-0 flex-col", className)}>
      <style href="miyuki-message-bubbles" precedence="miyuki">{`
        @keyframes miyuki-message-bubbles-rise { 0%, 60%, 100% { transform: translateY(0); opacity: 0.55; } 30% { transform: translateY(-3px); opacity: 1; } }
        @keyframes miyuki-message-bubbles-fade { to { opacity: 0; } }
      `}</style>
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain">
        <div role="log" aria-label={ariaLabel} className="flex flex-col px-4 py-3">
          {rows.map((row) => (
            <Bubble key={row.key} row={row} footer={footer} reduce={reduce} typingLabel={typingLabel} />
          ))}
        </div>
      </div>
      {children != null && <div ref={footRef}>{children}</div>}
    </div>
  );
}

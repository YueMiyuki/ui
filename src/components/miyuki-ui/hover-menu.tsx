"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Popover, useLocale } from "react-aria-components";
import { joinBoxes, type PointerBox, useForgivingEdge, usePointerIntent } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const GUARD = 400;
const RING = 12;
const LOOK = 90;
const REACH = "--hover-menu-reach";
const ROOT = "root";

const keyframes = `
@keyframes miyuki-hover-menu-in {
  from { opacity: 0; transform: translate(var(--miyuki-hover-menu-x, 0), var(--miyuki-hover-menu-y, 0)) scale(0.96); }
}
@keyframes miyuki-hover-menu-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-hover-menu-fade-in { from { opacity: 0; } }
@keyframes miyuki-hover-menu-fade-out { to { opacity: 0; } }
`;

type Via = "pointer" | "press" | "keys";
type Edge = "first" | "last";

export type HoverMenuSide = "bottom" | "top" | "right" | "left";
export type HoverMenuAlign = "start" | "center" | "end";

export interface HoverMenuEdgeEvent {
  type: "hold" | "return" | "close";
  speed: number;
  reach: number;
  elapsed: number;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MenuContextValue {
  id: string;
  open: boolean;
  disabled: boolean;
  path: string[];
  triggerId: string;
  trigger: RefObject<HTMLButtonElement | null>;
  panels: Map<string, HTMLElement>;
  subs: Map<string, HTMLElement>;
  focusOn: RefObject<{ key: string; edge: Edge } | null>;
  owns: (node: Node | null) => boolean;
  show: (via: Via, focus?: Edge) => void;
  hide: (refocus?: boolean) => void;
  press: (keyboard: boolean) => void;
  openSub: (sub: string, depth: number, focus?: Edge) => void;
  closeSub: (depth: number, refocus?: boolean) => void;
}

interface SubContextValue {
  id: string;
  depth: number;
  open: boolean;
  trigger: RefObject<HTMLElement | null>;
}

const MenuContext = createContext<MenuContextValue | null>(null);
const ScopeContext = createContext({ key: ROOT, depth: 0 });
const SubContext = createContext<SubContextValue | null>(null);

function useMenu(part: string) {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error(`${part} must be used inside HoverMenu`);
  return ctx;
}

const clock = () => performance.now();

let current: (() => void) | null = null;

function side(ax: number, ay: number, bx: number, by: number, px: number, py: number) {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

function items(panel: Element | null) {
  return Array.from(panel?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
}

export interface HoverMenuProps extends ComponentProps<"div"> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  forgiveness?: number;
  maxReach?: number;
  restDelay?: number;
  openDelay?: number;
  showReach?: boolean;
  disabled?: boolean;
  onEdge?: (event: HoverMenuEdgeEvent) => void;
}

export function HoverMenu({
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  forgiveness = 1,
  maxReach = 120,
  restDelay = 260,
  openDelay = 0,
  showReach = false,
  disabled = false,
  onEdge,
  className,
  children,
  onKeyDown,
  onBlur,
  ref,
  ...props
}: HoverMenuProps) {
  const id = useId();
  const root = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const focusOn = useRef<{ key: string; edge: Edge } | null>(null);
  const [panels] = useState(() => new Map<string, HTMLElement>());
  const [subs] = useState(() => new Map<string, HTMLElement>());
  const [inner, setInner] = useState(defaultOpen);
  const [path, setPath] = useState<string[]>([]);
  const [boxes, setBoxes] = useState<Box[] | null>(null);
  const open = controlled ?? inner;
  const isControlled = controlled !== undefined;

  const via = useRef<Via | null>(null);
  const openedAt = useRef(0);
  const opening = useRef(0);
  const trail = useRef({ at: new Float64Array(RING), x: new Float64Array(RING), y: new Float64Array(RING), head: 0 });
  const live = useRef({ onOpenChange, openDelay, path, open });
  useEffect(() => {
    live.current = { onOpenChange, openDelay, path, open };
  });

  const set = useCallback(
    (next: boolean) => {
      if (!isControlled) setInner(next);
      live.current.onOpenChange?.(next);
    },
    [isControlled],
  );

  const owns = useCallback(
    (node: Node | null) => {
      if (!node) return false;
      if (root.current?.contains(node)) return true;
      for (const panel of panels.values()) if (panel.contains(node)) return true;
      return false;
    },
    [panels],
  );

  const hide = useCallback(
    (refocus = false) => {
      window.clearTimeout(opening.current);
      if (refocus) trigger.current?.focus();
      setPath([]);
      set(false);
    },
    [set],
  );

  const bodies = () => {
    const t = trigger.current;
    if (!t) return [];
    const a = t.getBoundingClientRect();
    const list: PointerBox[] = [a];
    const first = panels.get(ROOT);
    if (first) list.push(joinBoxes(a, first.getBoundingClientRect()));
    for (const sub of live.current.path) {
      const panel = panels.get(sub);
      if (panel) list.push(joinBoxes(subs.get(sub)?.getBoundingClientRect() ?? a, panel.getBoundingClientRect()));
    }
    return list;
  };

  const heading = (depth: number, x: number, y: number) => {
    const target = panels.get(live.current.path[depth]);
    if (!target) return false;
    const ring = trail.current;
    const now = clock();
    let from = -1;
    for (let i = 0; i < RING; i++) {
      const age = now - ring.at[i];
      if (age < LOOK || age > 400) continue;
      if (from < 0 || ring.at[i] > ring.at[from]) from = i;
    }
    if (from < 0) return false;
    const px = ring.x[from];
    const py = ring.y[from];
    if (Math.hypot(x - px, y - py) < 3) return false;
    const r = target.getBoundingClientRect();
    const near = r.left >= px ? r.left : r.right <= px ? r.right : r.left + r.width / 2;
    const s1 = side(px, py, near, r.top - 12, x, y);
    const s2 = side(near, r.top - 12, near, r.bottom + 12, x, y);
    const s3 = side(near, r.bottom + 12, px, py, x, y);
    return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
  };

  const land = (element: Element | null, rested: boolean, x: number, y: number) => {
    const item = element?.closest<HTMLElement>("[data-hover-menu-item]");
    const panel = item?.closest<HTMLElement>("[data-hover-menu-panel]");
    if (!item || !panel || panel.dataset.hoverMenuPanel !== id || item.getAttribute("aria-disabled") === "true") return;
    const depth = Number(panel.dataset.depth);
    const sub = item.dataset.hoverMenuSub;
    const now = live.current.path;
    if (sub ? now[depth] === sub : now.length <= depth) return;
    if (!rested && now.length > depth && heading(depth, x, y)) return;
    setPath(sub ? now.slice(0, depth).concat(sub) : now.slice(0, depth));
  };

  const edge = useForgivingEdge({
    active: open && !disabled,
    bodies,
    onLeave: hide,
    forgiveness,
    maxReach,
    restDelay,
    onEdge,
    onReach(reach) {
      root.current?.style.setProperty(REACH, `${reach.toFixed(1)}px`);
    },
    onMove(m) {
      const ring = trail.current;
      ring.at[ring.head] = clock();
      ring.x[ring.head] = m.x;
      ring.y[ring.head] = m.y;
      ring.head = (ring.head + 1) % RING;
    },
    onRest(m, inside) {
      if (inside) land(document.elementFromPoint(m.x, m.y), true, m.x, m.y);
    },
  });

  const show = useCallback(
    (how: Via, focus?: Edge) => {
      window.clearTimeout(opening.current);
      via.current = how;
      focusOn.current = focus ? { key: ROOT, edge: focus } : null;
      openedAt.current = clock();
      edge.arm(how === "pointer");
      setPath([]);
      set(true);
    },
    [set, edge.arm],
  );

  const press = useCallback(
    (keyboard: boolean) => {
      if (!open) return show(keyboard ? "keys" : "press", keyboard ? "first" : undefined);
      if (!keyboard && via.current === "pointer" && clock() - openedAt.current < GUARD) return;
      hide();
    },
    [open, show, hide],
  );

  const openSub = useCallback((sub: string, depth: number, focus?: Edge) => {
    if (focus) focusOn.current = { key: sub, edge: focus };
    setPath((now) => (now[depth - 1] === sub ? now : now.slice(0, depth - 1).concat(sub)));
  }, []);

  const closeSub = useCallback(
    (depth: number, refocus = false) => {
      const now = live.current.path;
      if (now.length < depth) return;
      if (refocus) subs.get(now[depth - 1])?.focus();
      setPath(now.slice(0, depth - 1));
    },
    [subs],
  );

  usePointerIntent({
    selector: "[data-hover-menu-trigger], [data-hover-menu-item]",
    disabled,
    onIntent(element, { source }) {
      if (source !== "hover") return;
      if (element !== trigger.current) {
        if (!open) return;
        const ring = trail.current;
        const last = (ring.head - 1 + RING) % RING;
        return land(element, false, ring.x[last], ring.y[last]);
      }
      if (open) return;
      const wait = live.current.openDelay;
      window.clearTimeout(opening.current);
      if (wait > 0) opening.current = window.setTimeout(() => show("pointer"), wait);
      else show("pointer");
    },
    onIntentEnd(element) {
      if (element === trigger.current) window.clearTimeout(opening.current);
    },
  });

  useEffect(() => {
    if (!open) return;
    const close = () => hide();
    if (current && current !== close) current();
    current = close;
    const onDown = (event: PointerEvent) => {
      if (!owns(event.target as Node | null)) hide();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      if (current === close) current = null;
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, hide, owns]);

  useEffect(() => () => window.clearTimeout(opening.current), []);

  useLayoutEffect(() => {
    if (!open || !showReach) return;
    const el = root.current;
    const t = trigger.current;
    if (!el || !t) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      const k = el.offsetWidth ? o.width / el.offsetWidth : 1;
      const a = t.getBoundingClientRect();
      const list: PointerBox[] = [a];
      const first = panels.get(ROOT);
      if (first) list.push(joinBoxes(a, first.getBoundingClientRect()));
      for (const sub of path) {
        const panel = panels.get(sub);
        if (panel) list.push(joinBoxes(subs.get(sub)?.getBoundingClientRect() ?? a, panel.getBoundingClientRect()));
      }
      setBoxes(
        list.map((r) => ({
          left: (r.left - o.left) / k,
          top: (r.top - o.top) / k,
          width: (r.right - r.left) / k,
          height: (r.bottom - r.top) / k,
        })),
      );
    };
    measure();
    const frame = requestAnimationFrame(measure);
    const late = window.setTimeout(measure, 260);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
    };
  }, [open, showReach, path, panels, subs]);

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      root.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <div
      {...props}
      ref={setRoot}
      data-open={open ? "" : undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.key !== "Escape" || !open) return;
        event.stopPropagation();
        hide(owns(document.activeElement));
      }}
      onBlur={(event) => {
        onBlur?.(event);
        const next = event.relatedTarget as Node | null;
        if (open && next && !owns(next)) hide();
      }}
      className={cn("relative inline-flex", className)}
    >
      <MenuContext
        value={{
          id,
          open,
          disabled,
          path,
          triggerId: `${id}-trigger`,
          trigger,
          panels,
          subs,
          focusOn,
          owns,
          show,
          hide,
          press,
          openSub,
          closeSub,
        }}
      >
        {children}
      </MenuContext>
      {showReach && boxes && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 z-40 opacity-0 transition-opacity duration-150 dark:[--hover-menu-wash:0.22]",
            open && "opacity-[var(--hover-menu-wash,0.16)]",
          )}
        >
          {boxes.map((box, i) => (
            <span
              key={String(i)}
              className={cn(
                "absolute shadow-[0_0_0_var(--hover-menu-reach,0px)_var(--brand)] transition-shadow duration-200 ease-out motion-reduce:transition-none",
                i === 0 ? "rounded-lg" : "rounded-xl",
              )}
              style={box}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export interface HoverMenuTriggerProps extends ComponentProps<"button"> {
  chevron?: boolean;
}

export function HoverMenuTrigger({
  chevron = true,
  className,
  children,
  onClick,
  onKeyDown,
  disabled,
  ref,
  ...props
}: HoverMenuTriggerProps) {
  const ctx = useMenu("HoverMenuTrigger");
  const setRef = useCallback(
    (node: HTMLButtonElement | null) => {
      ctx.trigger.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ctx.trigger, ref],
  );
  return (
    <button
      type="button"
      {...props}
      ref={setRef}
      id={ctx.triggerId}
      data-hover-menu-trigger=""
      aria-haspopup="menu"
      aria-expanded={ctx.open}
      disabled={ctx.disabled || disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) ctx.press(event.detail === 0);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const to = event.key === "ArrowDown" ? "first" : "last";
        if (!ctx.open) return ctx.show("keys", to);
        const list = items(ctx.panels.get(ROOT) ?? null);
        (to === "first" ? list[0] : list[list.length - 1])?.focus();
      }}
      className={cn(
        "inline-flex h-9 cursor-default items-center gap-1.5 rounded-lg text-sm font-medium whitespace-nowrap text-foreground/80 outline-none select-none",
        chevron ? "ps-3 pe-2.5" : "px-3",
        "transition-[color,background-color,box-shadow] duration-150 hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground",
        "focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      {children}
      {chevron && (
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 opacity-60 transition-transform duration-200 ease-settle motion-reduce:transition-none",
            ctx.open && "rotate-180",
          )}
        />
      )}
    </button>
  );
}

const placements: Record<HoverMenuSide, Record<HoverMenuAlign, string>> = {
  bottom: { start: "bottom start", center: "bottom", end: "bottom end" },
  top: { start: "top start", center: "top", end: "top end" },
  right: { start: "right top", center: "right", end: "right bottom" },
  left: { start: "left top", center: "left", end: "left bottom" },
};

export interface HoverMenuContentProps extends Omit<ComponentProps<"div">, "ref"> {
  side?: HoverMenuSide;
  align?: HoverMenuAlign;
  offset?: number;
  closeOnSelect?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export function HoverMenuContent({
  side: at = "bottom",
  align = "start",
  offset = 6,
  ...props
}: HoverMenuContentProps) {
  const ctx = useMenu("HoverMenuContent");
  return (
    <Panel
      {...props}
      name={ROOT}
      depth={0}
      anchor={ctx.trigger}
      labelledBy={ctx.triggerId}
      isOpen={ctx.open}
      onClose={ctx.hide}
      side={at}
      align={align}
      offset={offset}
    />
  );
}

interface PanelProps extends HoverMenuContentProps {
  name: string;
  depth: number;
  anchor: RefObject<HTMLElement | null>;
  labelledBy: string;
  isOpen: boolean;
  onClose: () => void;
  side: HoverMenuSide;
  align: HoverMenuAlign;
  offset: number;
  crossOffset?: number;
}

function Panel({
  name,
  depth,
  anchor,
  labelledBy,
  isOpen,
  onClose,
  side: at,
  align,
  offset,
  crossOffset,
  closeOnSelect = true,
  className,
  children,
  onKeyDown,
  onClick,
  style,
  ref,
  ...props
}: PanelProps) {
  const ctx = useMenu("HoverMenuContent");
  const { direction } = useLocale();
  const [half, setHalf] = useState(0);
  const upright = at === "bottom" || at === "top";
  const typed = useRef({ text: "", at: 0 });

  useLayoutEffect(() => {
    const t = anchor.current;
    if (isOpen && t) setHalf((upright ? t.offsetWidth : t.offsetHeight) / 2);
  }, [isOpen, anchor, upright]);

  const along =
    align === "center" ? "50%" : align === "start" ? `min(${half}px, 100%)` : `max(calc(100% - ${half}px), 0%)`;

  const setPanel = (node: HTMLElement | null) => {
    if (node) {
      node.dataset.hoverMenuPanel = ctx.id;
      node.dataset.depth = String(depth);
      ctx.panels.set(name, node);
    } else ctx.panels.delete(name);
    if (typeof ref === "function") ref(node as HTMLDivElement | null);
    else if (ref) ref.current = node as HTMLDivElement | null;
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.target as Node)) return;
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const list = items(event.currentTarget);
    const i = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      event.preventDefault();
      event.stopPropagation();
      list[(n + list.length) % list.length]?.focus();
    };
    if (event.key === "ArrowDown") return go(i + 1);
    if (event.key === "ArrowUp") return go(i < 0 ? list.length - 1 : i - 1);
    if (event.key === "Home") return go(0);
    if (event.key === "End") return go(list.length - 1);
    if (event.key === "Tab") return ctx.hide();
    const back = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    if (event.key === "Escape" || (event.key === back && depth > 0)) {
      event.preventDefault();
      event.stopPropagation();
      if (depth > 0) ctx.closeSub(depth, true);
      else ctx.hide(true);
      return;
    }
    if (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.metaKey || event.altKey) return;
    event.stopPropagation();
    const now = clock();
    const memo = typed.current;
    memo.text = now - memo.at > 600 ? event.key : memo.text + event.key;
    memo.at = now;
    const needle = memo.text.toLowerCase();
    const from = memo.text.length > 1 ? Math.max(i, 0) : i + 1;
    for (let k = 0; k < list.length; k++) {
      const item = list[(from + k) % list.length];
      if (!item.textContent?.trim().toLowerCase().startsWith(needle)) continue;
      item.focus();
      break;
    }
  };

  return (
    <>
      <style href="miyuki-hover-menu" precedence="miyuki">
        {keyframes}
      </style>
      <Popover
        ref={setPanel}
        triggerRef={anchor}
        isOpen={isOpen}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        isNonModal
        isKeyboardDismissDisabled
        shouldCloseOnInteractOutside={(element) => !ctx.owns(element)}
        placement={placements[at][align] as ComponentProps<typeof Popover>["placement"]}
        offset={offset}
        crossOffset={crossOffset}
        className={cn(
          "w-max max-w-[min(22rem,calc(100vw-1rem))] min-w-48 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none",
          "origin-[var(--miyuki-hover-menu-ox)_var(--miyuki-hover-menu-oy)]",
          upright
            ? "[--miyuki-hover-menu-oy:0%] data-[placement=top]:[--miyuki-hover-menu-oy:100%]"
            : "[--miyuki-hover-menu-ox:0%] data-[placement=left]:[--miyuki-hover-menu-ox:100%]",
          "data-[placement=top]:[--miyuki-hover-menu-y:4px] data-[placement=bottom]:[--miyuki-hover-menu-y:-4px]",
          "data-[placement=left]:[--miyuki-hover-menu-x:4px] data-[placement=right]:[--miyuki-hover-menu-x:-4px]",
          "data-[entering]:animate-[miyuki-hover-menu-in_200ms_cubic-bezier(0.22,1,0.36,1)]",
          "data-[exiting]:animate-[miyuki-hover-menu-out_120ms_ease-in_forwards]",
          "motion-reduce:data-[entering]:animate-[miyuki-hover-menu-fade-in_120ms_ease-out]",
          "motion-reduce:data-[exiting]:animate-[miyuki-hover-menu-fade-out_100ms_ease-in_forwards]",
          className,
        )}
        style={
          {
            [upright ? "--miyuki-hover-menu-ox" : "--miyuki-hover-menu-oy"]: along,
            ...style,
          } as CSSProperties
        }
      >
        <ScopeContext value={{ key: name, depth }}>
          <List
            {...props}
            name={name}
            labelledBy={labelledBy}
            onKeyDown={keys}
            onClick={(event) => {
              if (!event.currentTarget.contains(event.target as Node)) return;
              onClick?.(event);
              if (event.defaultPrevented || !closeOnSelect) return;
              const item = (event.target as Element).closest<HTMLElement>('[role="menuitem"]');
              if (!item || item.getAttribute("aria-disabled") === "true" || item.dataset.hoverMenuSub) return;
              ctx.hide(event.detail === 0);
            }}
          >
            {children}
          </List>
        </ScopeContext>
      </Popover>
    </>
  );
}

function List({ name, labelledBy, children, ...props }: ComponentProps<"div"> & { name: string; labelledBy: string }) {
  const ctx = useMenu("HoverMenuContent");
  const self = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const want = ctx.focusOn.current;
    if (!want || want.key !== name) return;
    ctx.focusOn.current = null;
    const list = items(self.current);
    (want.edge === "first" ? list[0] : list[list.length - 1])?.focus();
  }, [ctx.focusOn, name]);

  return (
    <div
      {...props}
      ref={self}
      role="menu"
      aria-labelledby={labelledBy}
      aria-orientation="vertical"
      className="outline-none"
    >
      {children}
    </div>
  );
}

const row = cn(
  "flex w-full cursor-default items-start gap-2.5 rounded-md py-1.5 text-left text-sm outline-none select-none",
  "transition-colors duration-100 hover:bg-accent focus-visible:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50",
);

function Face({
  icon,
  description,
  tone,
  children,
}: {
  icon?: ReactNode;
  description?: ReactNode;
  tone: "default" | "destructive";
  children?: ReactNode;
}) {
  return (
    <>
      {icon != null && (
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex size-4 shrink-0 items-center justify-center [&>svg]:size-4",
            tone === "destructive" ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{children}</span>
        {description != null && (
          <span className="text-[13px] leading-[18px] font-normal text-muted-foreground">{description}</span>
        )}
      </span>
    </>
  );
}

function useFollow(disabled: boolean) {
  const ctx = useMenu("HoverMenuItem");
  return (event: ReactPointerEvent<HTMLElement>) => {
    if (disabled || event.pointerType !== "mouse") return;
    const active = document.activeElement;
    if (active !== event.currentTarget && ctx.owns(active)) event.currentTarget.focus({ preventScroll: true });
  };
}

export interface HoverMenuItemProps {
  href?: string;
  target?: string;
  rel?: string;
  icon?: ReactNode;
  description?: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "destructive";
  disabled?: boolean;
  onAction?: () => void;
  className?: string;
  children?: ReactNode;
}

export function HoverMenuItem({
  href,
  target,
  rel,
  icon,
  description,
  hint,
  tone = "default",
  disabled = false,
  onAction,
  className,
  children,
}: HoverMenuItemProps) {
  const follow = useFollow(disabled);
  const shared = {
    role: "menuitem",
    tabIndex: -1,
    "data-hover-menu-item": "",
    "aria-disabled": disabled || undefined,
    onPointerMove: follow,
    onClick: (event: ReactMouseEvent<HTMLElement>) => {
      if (disabled) return event.preventDefault();
      onAction?.();
    },
    className: cn(
      row,
      icon != null ? "ps-2 pe-2.5" : "px-2.5",
      tone === "destructive" ? "text-destructive" : "text-foreground",
      className,
    ),
  } as const;
  const body = (
    <>
      <Face icon={icon} description={description} tone={tone}>
        {children}
      </Face>
      {hint != null && <span className="ml-4 shrink-0 text-xs text-muted-foreground tabular-nums">{hint}</span>}
    </>
  );
  if (href !== undefined && !disabled) {
    return (
      <a {...shared} href={href} target={target} rel={rel}>
        {body}
      </a>
    );
  }
  return (
    <button {...shared} type="button">
      {body}
    </button>
  );
}

export interface HoverMenuSubProps {
  children?: ReactNode;
}

export function HoverMenuSub({ children }: HoverMenuSubProps) {
  const ctx = useMenu("HoverMenuSub");
  const scope = useContext(ScopeContext);
  const id = useId();
  const trigger = useRef<HTMLElement | null>(null);
  return (
    <SubContext value={{ id, depth: scope.depth + 1, open: ctx.open && ctx.path[scope.depth] === id, trigger }}>
      {children}
    </SubContext>
  );
}

function useSub(part: string) {
  const sub = useContext(SubContext);
  if (!sub) throw new Error(`${part} must be used inside HoverMenuSub`);
  return sub;
}

export interface HoverMenuSubTriggerProps {
  icon?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}

export function HoverMenuSubTrigger({
  icon,
  description,
  disabled = false,
  className,
  children,
}: HoverMenuSubTriggerProps) {
  const ctx = useMenu("HoverMenuSubTrigger");
  const sub = useSub("HoverMenuSubTrigger");
  const { direction } = useLocale();
  const follow = useFollow(disabled);
  const setRef = (node: HTMLButtonElement | null) => {
    sub.trigger.current = node;
    if (node) ctx.subs.set(sub.id, node);
    else ctx.subs.delete(sub.id);
  };
  return (
    <button
      ref={setRef}
      type="button"
      id={`${sub.id}-trigger`}
      role="menuitem"
      tabIndex={-1}
      data-hover-menu-item=""
      data-hover-menu-sub={sub.id}
      aria-haspopup="menu"
      aria-expanded={sub.open}
      aria-disabled={disabled || undefined}
      onPointerMove={follow}
      onClick={() => {
        if (!disabled) ctx.openSub(sub.id, sub.depth);
      }}
      onKeyDown={(event) => {
        const forward = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
        if (disabled || (event.key !== forward && event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        event.stopPropagation();
        ctx.openSub(sub.id, sub.depth, "first");
        const list = items(ctx.panels.get(sub.id) ?? null);
        list[0]?.focus();
      }}
      className={cn(row, icon != null ? "ps-2 pe-2.5" : "px-2.5", "text-foreground aria-expanded:bg-accent", className)}
    >
      <Face icon={icon} description={description} tone="default">
        {children}
      </Face>
      <ChevronRight aria-hidden="true" className="mt-0.5 ml-4 size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
    </button>
  );
}

export function HoverMenuSubContent({
  side: at = "right",
  align = "start",
  offset = 9,
  ...props
}: HoverMenuContentProps) {
  const ctx = useMenu("HoverMenuSubContent");
  const sub = useSub("HoverMenuSubContent");
  const close = useCallback(() => ctx.closeSub(sub.depth), [ctx.closeSub, sub.depth]);
  return (
    <Panel
      {...props}
      name={sub.id}
      depth={sub.depth}
      anchor={sub.trigger}
      labelledBy={`${sub.id}-trigger`}
      isOpen={sub.open}
      onClose={close}
      side={at}
      align={align}
      offset={offset}
      crossOffset={align === "start" ? -7 : align === "end" ? 7 : 0}
    />
  );
}

export function HoverMenuLabel({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground select-none", className)} />;
}

export function HoverMenuSeparator({ className, ...props }: ComponentProps<"div">) {
  return <div role="separator" {...props} className={cn("-mx-1.5 my-1.5 h-px bg-border", className)} />;
}

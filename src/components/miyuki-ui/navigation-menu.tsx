"use client";

import { ChevronDown } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "motion/react";
import {
  type ComponentProps,
  createContext,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button as AriaButton, Disclosure, DisclosurePanel } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";
import { joinBoxes, type PointerBox, useForgivingEdge, usePointerIntent } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

const GUARD = 400;
const RING = 12;
const LOOK = 90;
const WARM = 600;
const EDGE = 8;
const NARROW = 640;
const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const OUT = [0.22, 1, 0.36, 1] as const;
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const clock = () => performance.now();

type Via = "pointer" | "press" | "keys";
type Layout = "row" | "list";
type Open = { active: string | null; swap: boolean };
type Motion = { swap: boolean; reduce: boolean };

interface RowContextValue {
  active: string | null;
  swap: boolean;
  reduce: boolean;
  triggers: Map<string, HTMLElement>;
  labels: Map<string, HTMLElement>;
  panels: Map<string, HTMLElement>;
  focusOn: RefObject<string | null>;
  warm: RefObject<number>;
  show: (id: string, via: Via, focus?: boolean) => void;
  hide: (refocus?: boolean) => void;
  press: (id: string, keyboard: boolean) => void;
  point: (kind: "hot" | "focus", id: string | null) => void;
}

const LayoutContext = createContext<Layout>("row");
const RowContext = createContext<RowContextValue | null>(null);

function useRow() {
  const ctx = useContext(RowContext);
  if (!ctx) throw new Error("NavigationMenuItem must be used inside NavigationMenu");
  return ctx;
}

function side(ax: number, ay: number, bx: number, by: number, px: number, py: number) {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

function hang(el: HTMLElement, anchor: { left: number; width: number }, end: boolean) {
  const box = el.offsetParent instanceof HTMLElement ? el.offsetParent : el.parentElement;
  if (!box) return;
  const outer = box.getBoundingClientRect();
  const k = box.offsetWidth ? outer.width / box.offsetWidth : 1;
  const width = el.offsetWidth;
  let left = end ? anchor.left + anchor.width - width : anchor.left;
  const view = document.documentElement.clientWidth;
  const over = outer.left + (left + width) * k - (view - EDGE);
  if (over > 0) left -= over / k;
  const under = EDGE - (outer.left + left * k);
  if (under > 0) left += under / k;
  el.style.left = `${Math.round(left)}px`;
  const ox = Math.min(Math.max(anchor.left + anchor.width / 2 - left, 0), width);
  el.style.transformOrigin = `${Math.round(ox)}px 0px`;
}

const panelMotion: Variants = {
  hidden: ({ swap, reduce }: Motion) =>
    swap ? { opacity: 1, y: 0, scale: 1 } : reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 },
  shown: ({ reduce }: Motion) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: reduce ? { duration: 0.12, ease: "easeOut" } : { duration: 0.2, ease: OUT },
  }),
  gone: ({ swap, reduce }: Motion) =>
    swap
      ? { opacity: 0, transition: { duration: 0 } }
      : reduce
        ? { opacity: 0, transition: { duration: 0.1, ease: "easeIn" } }
        : { opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: "easeIn" } },
};

export interface NavigationMenuProps extends Omit<ComponentProps<"nav">, "children"> {
  menuLabel?: ReactNode;
  children?: ReactNode;
}

export function NavigationMenu({
  menuLabel = "Menu",
  "aria-label": ariaLabel = "Main",
  className,
  children,
  ref,
  ...props
}: NavigationMenuProps) {
  const self = useRef<HTMLElement | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    const nav = self.current;
    const box = nav?.parentElement ?? nav;
    if (!box) return;
    const measure = () => {
      const cs = getComputedStyle(box);
      const width = box.clientWidth - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
      setLayout(width < NARROW ? "list" : "row");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const setRef = useCallback(
    (node: HTMLElement | null) => {
      self.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <nav
      {...props}
      ref={setRef}
      aria-label={ariaLabel}
      data-layout={layout ?? undefined}
      className={cn("relative", className)}
    >
      {layout !== "list" && <Row className={layout === null ? "max-sm:hidden" : undefined}>{children}</Row>}
      {layout !== "row" && (
        <Compact label={menuLabel} className={layout === null ? "sm:hidden" : undefined}>
          {children}
        </Compact>
      )}
    </nav>
  );
}

function Row({ className, children }: { className?: string; children?: ReactNode }) {
  const reduce = useReducedMotion() === true;
  const row = useRef<HTMLUListElement | null>(null);
  const [triggers] = useState(() => new Map<string, HTMLElement>());
  const [labels] = useState(() => new Map<string, HTMLElement>());
  const [panels] = useState(() => new Map<string, HTMLElement>());
  const [state, setState] = useState<Open>({ active: null, swap: false });
  const live = useRef(state);
  const via = useRef<Via>("press");
  const openedAt = useRef(0);
  const focusOn = useRef<string | null>(null);
  const warm = useRef(0);
  const marks = useRef<{ hot: string | null; focus: string | null }>({ hot: null, focus: null });
  const draw = useRef<((target: HTMLElement | null) => void) | null>(null);
  const trail = useRef({ at: new Float64Array(RING), x: new Float64Array(RING), y: new Float64Array(RING), head: 0 });
  const { active, swap } = state;

  const refresh = useCallback(() => {
    const m = marks.current;
    const id = m.hot ?? m.focus ?? live.current.active;
    draw.current?.(id === null ? null : (labels.get(id) ?? null));
  }, [labels]);

  const commit = useCallback(
    (next: Open) => {
      live.current = next;
      setState(next);
      refresh();
    },
    [refresh],
  );

  const point = useCallback(
    (kind: "hot" | "focus", id: string | null) => {
      marks.current[kind] = id;
      refresh();
    },
    [refresh],
  );

  const hide = useCallback(
    (refocus = false) => {
      const was = live.current.active;
      if (was === null) return;
      if (refocus) triggers.get(was)?.focus();
      commit({ active: null, swap: false });
    },
    [commit, triggers],
  );

  const heading = (x: number, y: number, vx: number, vy: number) => {
    const now = live.current.active;
    const panel = now === null ? null : panels.get(now);
    if (!panel) return false;
    const r = panel.getBoundingClientRect();
    if (y >= r.top) return false;
    if (vy > 20 && vy > 0.08 * Math.abs(vx)) {
      const hit = x + (vx * (r.top - y)) / vy;
      if (hit >= r.left - 12 && hit <= r.right + 12) return true;
    }
    const ring = trail.current;
    const t = clock();
    let from = -1;
    for (let i = 0; i < RING; i++) {
      const age = t - ring.at[i];
      if (age < LOOK || age > 400) continue;
      if (from < 0 || ring.at[i] > ring.at[from]) from = i;
    }
    if (from < 0) return false;
    const px = ring.x[from];
    const py = ring.y[from];
    if (py >= r.top || y <= py || Math.hypot(x - px, y - py) < 3) return false;
    const s1 = side(px, py, r.left - 12, r.top, x, y);
    const s2 = side(r.left - 12, r.top, r.right + 12, r.top, x, y);
    const s3 = side(r.right + 12, r.top, px, py, x, y);
    return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
  };

  const land = (element: Element | null, rested: boolean, x = 0, y = 0, vx = 0, vy = 0) => {
    const top = element?.closest<HTMLElement>("[data-navigation-menu-top]");
    if (!top || !row.current?.contains(top)) return;
    const id = top.dataset.navigationMenuTop;
    if (!id || id === live.current.active) return;
    if (!rested && heading(x, y, vx, vy)) return;
    if (top instanceof HTMLButtonElement) {
      via.current = "pointer";
      openedAt.current = clock();
      commit({ active: id, swap: true });
      return;
    }
    warm.current = clock() + WARM;
    commit({ active: null, swap: false });
  };

  const { arm } = useForgivingEdge({
    active: active !== null,
    bodies: () => {
      const list: PointerBox[] = [];
      const items = row.current?.children;
      if (items && items.length > 0) {
        const a = items[0].getBoundingClientRect();
        const b = items[items.length - 1].getBoundingClientRect();
        list.push({
          left: Math.min(a.left, b.left),
          right: Math.max(a.right, b.right),
          top: Math.min(a.top, b.top),
          bottom: Math.max(a.bottom, b.bottom),
        });
      }
      const id = live.current.active;
      const t = id === null ? null : triggers.get(id);
      const p = id === null ? null : panels.get(id);
      if (t && p) list.push(joinBoxes(t.getBoundingClientRect(), p.getBoundingClientRect()));
      return list;
    },
    onLeave() {
      const id = live.current.active;
      const focused = document.activeElement;
      const li = id === null ? null : triggers.get(id)?.parentElement;
      if (li && focused && li.contains(focused) && focused.matches(":focus-visible")) return;
      hide();
    },
    onMove(m, inside) {
      const ring = trail.current;
      ring.at[ring.head] = clock();
      ring.x[ring.head] = m.x;
      ring.y[ring.head] = m.y;
      ring.head = (ring.head + 1) % RING;
      if (inside) land(document.elementFromPoint(m.x, m.y), false, m.x, m.y, m.vx, m.vy);
    },
    onRest(m, inside) {
      if (inside) land(document.elementFromPoint(m.x, m.y), true);
    },
  });

  const show = useCallback(
    (id: string, how: Via, focus = false) => {
      const now = live.current.active;
      via.current = how;
      openedAt.current = clock();
      arm(how === "pointer");
      if (now === id) {
        if (focus) panels.get(id)?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
        return;
      }
      focusOn.current = focus ? id : null;
      commit({ active: id, swap: now !== null });
    },
    [arm, commit, panels],
  );

  const press = useCallback(
    (id: string, keyboard: boolean) => {
      if (live.current.active !== id) return show(id, keyboard ? "keys" : "press", keyboard);
      if (!keyboard && via.current === "pointer" && clock() - openedAt.current < GUARD) return;
      hide(keyboard);
    },
    [show, hide],
  );

  usePointerIntent({
    root: row,
    selector: "[data-navigation-menu-top]",
    onIntent(element, { source }) {
      if (source !== "hover" || !(element instanceof HTMLButtonElement)) return;
      const id = element.dataset.navigationMenuTop;
      if (!id) return;
      if (live.current.active === null) show(id, "pointer");
      else land(element, true);
    },
  });

  useEffect(() => {
    if (active === null) return;
    const down = (event: globalThis.PointerEvent) => {
      if (!row.current?.contains(event.target as Node | null)) hide();
    };
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      hide(row.current?.contains(document.activeElement) ?? false);
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key);
    };
  }, [active, hide]);

  return (
    <RowContext value={{ active, swap, reduce, triggers, labels, panels, focusOn, warm, show, hide, press, point }}>
      <div className={cn("relative flex", className)}>
        <ul ref={row} className="flex items-center gap-0.5">
          {children}
        </ul>
        <Indicator draw={draw} reduce={reduce} />
      </div>
    </RowContext>
  );
}

function Indicator({
  draw,
  reduce,
}: {
  draw: RefObject<((target: HTMLElement | null) => void) | null>;
  reduce: boolean;
}) {
  const self = useRef<HTMLSpanElement | null>(null);
  const x = useSpring(0, SETTLE);
  const w = useSpring(0, SETTLE);
  const opacity = useMotionValue(0);

  useEffect(() => {
    const el = self.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    let shown: HTMLElement | null = null;
    let placed = false;
    let off = 0;
    const place = (target: HTMLElement, glide: boolean) => {
      const outer = box.getBoundingClientRect();
      const k = box.offsetWidth ? outer.width / box.offsetWidth : 1;
      const r = target.getBoundingClientRect();
      const nx = (r.left - outer.left) / k;
      const nw = r.width / k;
      if (glide) {
        x.set(nx);
        w.set(nw);
      } else {
        x.jump(nx);
        w.jump(nw);
      }
      placed = true;
    };
    draw.current = (target) => {
      cancelAnimationFrame(off);
      if (target) {
        if (target !== shown || !placed) place(target, !reduce && placed && opacity.get() > 0.2);
        shown = target;
        animate(opacity, 1, { duration: 0.15, ease: "easeOut" });
        return;
      }
      off = requestAnimationFrame(() => {
        shown = null;
        animate(opacity, 0, { duration: 0.12, ease: "easeIn" });
      });
    };
    const observer = new ResizeObserver(() => {
      if (shown) place(shown, false);
    });
    observer.observe(box);
    return () => {
      cancelAnimationFrame(off);
      observer.disconnect();
      draw.current = null;
    };
  }, [draw, reduce, x, w, opacity]);

  return (
    <motion.span
      ref={self}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[3px] left-0 h-0.5 w-px origin-left rounded-full bg-brand"
      style={{ x, scaleX: w, opacity }}
    />
  );
}

const topStyles = cn(
  "relative flex h-9 cursor-default items-center gap-1 rounded-lg text-sm font-medium whitespace-nowrap outline-none select-none",
  "text-foreground/70 transition-[color,box-shadow] duration-150 ease-settle hover:text-foreground focus-visible:text-foreground aria-expanded:text-foreground",
  "focus-visible:ring-[3px] focus-visible:ring-ring",
);

export interface NavigationMenuItemProps extends Omit<ComponentProps<"li">, "children"> {
  label: ReactNode;
  href?: string;
  children?: ReactNode;
}

export function NavigationMenuItem(props: NavigationMenuItemProps) {
  const layout = useContext(LayoutContext);
  return layout === "list" ? <ListItem {...props} /> : <RowItem {...props} />;
}

function RowItem({ label, href, children, className, onFocus, onBlur, ...props }: NavigationMenuItemProps) {
  const ctx = useRow();
  const id = useId();
  const open = ctx.active === id;
  const hasPanel = children != null;
  const panelId = `${id}-panel`;
  const keyed = useRef(false);
  const { triggers, labels } = ctx;

  const setTop = useCallback(
    (node: HTMLElement | null) => {
      if (node) triggers.set(id, node);
      else triggers.delete(id);
    },
    [triggers, id],
  );
  const setLabel = useCallback(
    (node: HTMLElement | null) => {
      if (node) labels.set(id, node);
      else labels.delete(id);
    },
    [labels, id],
  );

  const enter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    ctx.point("hot", id);
    if (hasPanel && ctx.active === null && clock() < ctx.warm.current) ctx.show(id, "pointer");
  };
  const leave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch") ctx.point("hot", null);
  };
  const focus = (event: FocusEvent<HTMLLIElement>) => {
    onFocus?.(event);
    if ((event.target as Element).matches(":focus-visible")) ctx.point("focus", id);
  };
  const blur = (event: FocusEvent<HTMLLIElement>) => {
    onBlur?.(event);
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    ctx.point("focus", null);
    if (open && next) ctx.hide();
  };

  if (!hasPanel) {
    return (
      <li {...props} onFocus={focus} onBlur={blur} className={cn("flex", className)}>
        <a
          ref={setTop}
          href={href}
          data-navigation-menu-top={id}
          onPointerEnter={enter}
          onPointerLeave={leave}
          className={cn(topStyles, "px-3")}
        >
          <span ref={setLabel}>{label}</span>
        </a>
      </li>
    );
  }

  const custom = { swap: ctx.swap, reduce: ctx.reduce };

  return (
    <li {...props} onFocus={focus} onBlur={blur} className={cn("relative flex", className)}>
      <button
        ref={setTop}
        type="button"
        data-navigation-menu-top={id}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClick={() => {
          const keyboard = keyed.current;
          keyed.current = false;
          ctx.press(id, keyboard);
        }}
        onKeyDown={(event) => {
          keyed.current = event.key === "Enter" || event.key === " ";
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          ctx.show(id, "keys", true);
        }}
        className={cn(topStyles, "ps-3 pe-2.5")}
      >
        <span ref={setLabel}>{label}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 opacity-60 transition-transform duration-200 ease-settle motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <AnimatePresence custom={custom}>
        {open && (
          <RowPanel key="panel" id={panelId} item={id} custom={custom}>
            {children}
          </RowPanel>
        )}
      </AnimatePresence>
    </li>
  );
}

function RowPanel({ id, item, custom, children }: { id: string; item: string; custom: Motion; children: ReactNode }) {
  const ctx = useRow();
  const self = useRef<HTMLDivElement | null>(null);
  const { panels, focusOn } = ctx;

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      self.current = node;
      if (node) panels.set(item, node);
      else panels.delete(item);
    },
    [panels, item],
  );

  useLayoutEffect(() => {
    const el = self.current;
    const li = el?.parentElement;
    if (!el || !li) return;
    const place = () => {
      const rtl = getComputedStyle(li).direction === "rtl";
      hang(el, { left: 0, width: li.offsetWidth }, rtl);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);

  useEffect(() => {
    if (focusOn.current !== item) return;
    focusOn.current = null;
    self.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [focusOn, item]);

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const k = event.key;
    if (k !== "ArrowDown" && k !== "ArrowUp" && k !== "Home" && k !== "End") return;
    const list = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (list.length === 0) return;
    event.preventDefault();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const n = k === "ArrowDown" ? i + 1 : k === "ArrowUp" ? (i < 0 ? -1 : i - 1) : k === "Home" ? 0 : -1;
    list[(n + list.length) % list.length]?.focus();
  };

  return (
    <motion.div
      ref={setRef}
      id={id}
      custom={custom}
      variants={panelMotion}
      initial="hidden"
      animate="shown"
      exit="gone"
      onKeyDown={keys}
      onClick={(event) => {
        if ((event.target as Element).closest("a[href]")) ctx.hide();
      }}
      className="absolute top-full left-0 z-50 mt-2 w-max max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none"
    >
      {children}
    </motion.div>
  );
}

function Compact({ label, className, children }: { label: ReactNode; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const keyed = useRef(false);
  const panelId = useId();

  const close = useCallback((refocus = false) => {
    if (refocus) button.current?.focus();
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const down = (event: globalThis.PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node | null)) close();
    };
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      close(wrap.current?.contains(document.activeElement) ?? false);
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key);
    };
  }, [open, close]);

  return (
    <div
      ref={wrap}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && !event.currentTarget.contains(next)) close();
      }}
      className={cn("relative flex justify-end", className)}
    >
      <Button
        ref={button}
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        iconStart={<MorphIcon shapes={morphIcons.menuClose} shape={open ? "close" : "menu"} strokeWidth={2} />}
        onPress={(event) => {
          keyed.current = event.pointerType === "keyboard";
          setOpen((v) => !v);
        }}
      >
        {label}
      </Button>
      <AnimatePresence>
        {open && (
          <ListPanel key="list" id={panelId} anchor={button} keyed={keyed} close={close}>
            {children}
          </ListPanel>
        )}
      </AnimatePresence>
    </div>
  );
}

function ListPanel({
  id,
  anchor,
  keyed,
  close,
  children,
}: {
  id: string;
  anchor: RefObject<HTMLButtonElement | null>;
  keyed: RefObject<boolean>;
  close: (refocus?: boolean) => void;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion() === true;
  const self = useRef<HTMLDivElement | null>(null);
  const custom = { swap: false, reduce };

  useLayoutEffect(() => {
    const el = self.current;
    const b = anchor.current;
    if (!el || !b) return;
    const place = () => {
      const rtl = getComputedStyle(el).direction === "rtl";
      hang(el, { left: b.offsetLeft, width: b.offsetWidth }, !rtl);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);

  useEffect(() => {
    if (keyed.current) self.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [keyed]);

  return (
    <motion.div
      ref={self}
      id={id}
      custom={custom}
      variants={panelMotion}
      initial="hidden"
      animate="shown"
      exit="gone"
      onClick={(event) => {
        if ((event.target as Element).closest("a[href]")) close();
      }}
      className={cn(
        "absolute top-full left-0 z-50 mt-2 w-[min(20rem,calc(100vw-1rem))] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none",
        "max-h-[min(32rem,calc(100dvh-5rem))] overflow-y-auto overscroll-contain",
      )}
    >
      <LayoutContext value="list">
        <ul className="flex flex-col gap-0.5">{children}</ul>
      </LayoutContext>
    </motion.div>
  );
}

const listRow = cn(
  "flex h-10 w-full cursor-default items-center rounded-md text-start text-sm font-medium text-foreground outline-none select-none",
  "transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
);

function ListItem({ label, href, children, className, ...props }: NavigationMenuItemProps) {
  if (children == null) {
    return (
      <li {...props} className={className}>
        <a href={href} className={cn(listRow, "px-3")}>
          <span>{label}</span>
        </a>
      </li>
    );
  }
  return (
    <li {...props} className={className}>
      <Disclosure className="group/item">
        <AriaButton slot="trigger" className={cn(listRow, "justify-between gap-3 ps-3 pe-2.5")}>
          <span>{label}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground transition-transform duration-200 ease-settle group-data-[expanded]/item:rotate-180 motion-reduce:transition-none"
          />
        </AriaButton>
        <DisclosurePanel
          className={cn(
            "grid grid-rows-[0fr] transition-[grid-template-rows] duration-[180ms] ease-[cubic-bezier(0.4,0,1,1)]",
            "group-data-[expanded]/item:grid-rows-[1fr] group-data-[expanded]/item:duration-[300ms] group-data-[expanded]/item:ease-settle",
            "motion-reduce:transition-none",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={cn(
                "px-1 pt-1 pb-2 opacity-0 -translate-y-1 transition-[opacity,translate] duration-[120ms] ease-out",
                "group-data-[expanded]/item:translate-y-0 group-data-[expanded]/item:opacity-100",
                "group-data-[expanded]/item:delay-[60ms] group-data-[expanded]/item:duration-[240ms] group-data-[expanded]/item:ease-settle",
                "motion-reduce:translate-y-0",
              )}
            >
              {children}
            </div>
          </div>
        </DisclosurePanel>
      </Disclosure>
    </li>
  );
}

export interface NavigationMenuLinkProps extends Omit<ComponentProps<"a">, "title" | "children"> {
  href: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
}

export function NavigationMenuLink({ title, description, icon, className, ...props }: NavigationMenuLinkProps) {
  return (
    <a
      {...props}
      className={cn(
        "group/link flex items-start gap-3 rounded-md p-3 text-start outline-none",
        "transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
        icon != null && "ps-2.5",
        className,
      )}
    >
      {icon != null && (
        <span
          aria-hidden="true"
          className="-mt-[3px] flex size-4 shrink-0 items-center justify-center text-muted-foreground transition-colors duration-150 group-hover/link:text-foreground [&>svg]:size-4"
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-1">
        <span
          className={cn(
            "text-sm leading-5 font-medium text-foreground",
            description != null ? "[text-box:trim-start_cap_alphabetic]" : "[text-box:trim-both_cap_alphabetic]",
          )}
        >
          {title}
        </span>
        {description != null && (
          <span className="text-[13px] leading-[18px] text-pretty text-muted-foreground [text-box:trim-end_cap_alphabetic]">
            {description}
          </span>
        )}
      </span>
    </a>
  );
}

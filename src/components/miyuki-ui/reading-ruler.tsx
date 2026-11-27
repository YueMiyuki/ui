"use client";

import { motion, useReducedMotion, useSpring } from "motion/react";
import { type ComponentProps, useCallback, useEffect, useRef } from "react";
import { type PointerMotion, usePointerMotion } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export interface ReadingRulerProps extends ComponentProps<"div"> {
  maxSpeed?: number;
  color?: string;
  restLine?: number;
  disabled?: boolean;
}

type Source = "pointer" | "touch" | "rest";

const SETTLE = { stiffness: 420, damping: 34 };

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const doc: Document = document;
  if (typeof doc.caretPositionFromPoint === "function") {
    const p = doc.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  if (typeof doc.caretRangeFromPoint === "function") {
    const r = doc.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

function glyphBox(range: Range, node: Text, offset: number, y: number) {
  let best: DOMRect | null = null;
  let gap = Number.POSITIVE_INFINITY;
  for (const [a, b] of [
    [offset, offset + 1],
    [offset - 1, offset],
  ]) {
    if (a < 0 || b > node.length) continue;
    range.setStart(node, a);
    range.setEnd(node, b);
    const rects = range.getClientRects();
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.height <= 0) continue;
      const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (d < gap) {
        gap = d;
        best = r;
      }
    }
    if (gap === 0) break;
  }
  return best;
}

function lineAt(root: HTMLElement, range: Range, index: number) {
  const lines: { top: number; bottom: number; node: Text }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n as Text;
    if (!text.data.trim()) continue;
    range.selectNodeContents(text);
    const rects = range.getClientRects();
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.height <= 0 || r.width <= 0) continue;
      const mid = (r.top + r.bottom) / 2;
      const line = lines.find((l) => mid > l.top && mid < l.bottom);
      if (line) {
        line.top = Math.min(line.top, r.top);
        line.bottom = Math.max(line.bottom, r.bottom);
      } else lines.push({ top: r.top, bottom: r.bottom, node: text });
    }
  }
  lines.sort((a, b) => a.top - b.top);
  return lines.length ? lines[Math.max(0, Math.min(lines.length - 1, Math.floor(index)))] : null;
}

export function ReadingRuler({
  maxSpeed = 140,
  color = "var(--brand)",
  restLine,
  disabled = false,
  ref,
  className,
  children,
  ...props
}: ReadingRulerProps) {
  const reduce = useReducedMotion() ?? false;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const y = useSpring(0, SETTLE);
  const height = useSpring(0, SETTLE);
  const state = useRef({
    shown: false,
    source: null as Source | null,
    hiddenAt: Number.NEGATIVE_INFINITY,
    over: false,
    pace: 0,
    at: 0,
    x: 0,
    y: 0,
    caret: null as { node: Text; offset: number; y: number } | null,
    leading: new WeakMap<Element, number>(),
    range: null as Range | null,
  });
  const live = useRef({ maxSpeed, reduce, restLine });
  useEffect(() => {
    live.current = { maxSpeed, reduce, restLine };
  });

  const measure = useCallback((top: number, bottom: number, owner: Element | null) => {
    const root = rootRef.current;
    if (!root) return null;
    const s = state.current;
    let lh = owner ? s.leading.get(owner) : 0;
    if (owner && lh === undefined) {
      lh = Number.parseFloat(getComputedStyle(owner).lineHeight);
      if (!Number.isFinite(lh)) lh = 0;
      s.leading.set(owner, lh);
    }
    const box = root.getBoundingClientRect();
    const k = root.offsetWidth ? box.width / root.offsetWidth : 1;
    const h = Math.max(bottom - top, (lh ?? 0) * k);
    return { top: (top + bottom - h) / 2, h, box, k };
  }, []);

  const show = useCallback(
    (line: { top: number; h: number; box: DOMRect; k: number }, source: Source) => {
      const root = rootRef.current;
      const band = bandRef.current;
      if (!root || !band) return;
      const s = state.current;
      const ty = (line.top - line.box.top) / line.k - root.clientTop;
      const th = line.h / line.k;
      if ((!s.shown && performance.now() - s.hiddenAt > 200) || live.current.reduce) {
        y.jump(ty);
        height.jump(th);
      } else {
        y.set(ty);
        height.set(th);
      }
      s.source = source;
      if (!s.shown) {
        s.shown = true;
        band.setAttribute("data-shown", "");
      }
    },
    [y, height],
  );

  const hide = useCallback(() => {
    const s = state.current;
    s.source = null;
    if (!s.shown) return;
    s.shown = false;
    s.hiddenAt = performance.now();
    bandRef.current?.removeAttribute("data-shown");
  }, []);

  const rest = useCallback(() => {
    const root = rootRef.current;
    const index = live.current.restLine;
    const s = state.current;
    s.range ??= document.createRange();
    const found = root && index !== undefined ? lineAt(root, s.range, index) : null;
    const line = found && measure(found.top, found.bottom, found.node.parentElement);
    if (line) show(line, "rest");
    else hide();
  }, [measure, show, hide]);

  const leave = useCallback(() => {
    if (live.current.restLine !== undefined) rest();
    else hide();
  }, [rest, hide]);

  const at = useCallback(
    (node: Text, offset: number, py: number) => {
      const s = state.current;
      s.range ??= document.createRange();
      const glyph = glyphBox(s.range, node, offset, py);
      return glyph && measure(glyph.top, glyph.bottom, node.parentElement);
    },
    [measure],
  );

  const place = useCallback(
    (px: number, py: number, source: Source) => {
      const root = rootRef.current;
      const caret = caretAt(px, py);
      if (!root || !caret || !(caret.node instanceof Text) || !root.contains(caret.node)) return false;
      const line = at(caret.node, caret.offset, py);
      if (!line || py < line.top - 0.5 || py > line.top + line.h + 0.5) return false;
      state.current.caret = { node: caret.node, offset: caret.offset, y: py };
      show(line, source);
      return true;
    },
    [at, show],
  );

  const inside = useCallback((px: number, py: number) => {
    const root = rootRef.current;
    if (!root) return false;
    const r = root.getBoundingClientRect();
    return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
  }, []);

  usePointerMotion({
    disabled,
    onMove(m: PointerMotion) {
      const s = state.current;
      s.x = m.x;
      s.y = m.y;
      const now = performance.now();
      s.pace += (m.speed - s.pace) * (1 - Math.exp(-Math.min(now - s.at, 100) / 60));
      s.at = now;
      s.over = inside(m.x, m.y);
      if (!s.over) {
        if (s.source !== "touch" && s.source !== "rest") leave();
        return;
      }
      const limit = live.current.maxSpeed;
      if (s.source === "pointer" ? s.pace > 3 * limit : s.pace >= limit) {
        if (s.source !== "touch") hide();
        return;
      }
      place(m.x, m.y, "pointer");
    },
    onRest(m: PointerMotion) {
      const s = state.current;
      s.pace = 0;
      s.x = m.x;
      s.y = m.y;
      s.over = inside(m.x, m.y);
      if (s.over) place(m.x, m.y, "pointer");
      else if (s.source !== "touch" && s.source !== "rest") leave();
    },
    onLeave() {
      const s = state.current;
      s.over = false;
      s.pace = 0;
      if (s.source !== "touch" && s.source !== "rest") leave();
    },
  });

  useEffect(() => {
    const root = rootRef.current;
    if (disabled || !root) {
      hide();
      return;
    }
    let frame = 0;
    const again = () => {
      frame = 0;
      const s = state.current;
      if (s.source === "pointer") {
        if (!inside(s.x, s.y) || !place(s.x, s.y, "pointer")) leave();
      } else if (s.source === "touch" && s.caret?.node.isConnected) {
        const line = at(s.caret.node, s.caret.offset, s.caret.y);
        if (line) show(line, "touch");
      } else if (!s.over && s.source !== "touch") leave();
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(again);
    };
    const tap = { id: -1, x: 0, y: 0, t: 0 };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !e.isPrimary) return;
      tap.id = e.pointerId;
      tap.x = e.clientX;
      tap.y = e.clientY;
      tap.t = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== tap.id) return;
      tap.id = -1;
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10 || e.timeStamp - tap.t > 600) return;
      if (inside(e.clientX, e.clientY) && place(e.clientX, e.clientY, "touch")) return;
      if (state.current.source === "touch") leave();
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === tap.id) tap.id = -1;
    };
    const scroll = () => {
      if (state.current.source === "pointer") later();
    };
    const sizes = new ResizeObserver(() => {
      state.current.leading = new WeakMap();
      later();
    });
    sizes.observe(root);
    document.fonts?.ready.then(later);
    const opts = { capture: true, passive: true };
    document.addEventListener("scroll", scroll, opts);
    document.addEventListener("pointerdown", down, opts);
    document.addEventListener("pointerup", up, opts);
    document.addEventListener("pointercancel", cancel, opts);
    return () => {
      sizes.disconnect();
      document.removeEventListener("scroll", scroll, opts);
      document.removeEventListener("pointerdown", down, opts);
      document.removeEventListener("pointerup", up, opts);
      document.removeEventListener("pointercancel", cancel, opts);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [disabled, hide, inside, place, leave, at, show]);

  useEffect(() => {
    const s = state.current;
    if (disabled || s.source === "pointer" || s.source === "touch") return;
    if (restLine === undefined) hide();
    else rest();
  }, [restLine, disabled, rest, hide]);

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <div ref={setRef} className={cn("relative isolate", className)} {...props}>
      <motion.div
        ref={bandRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 rounded-[4px] opacity-0 transition-opacity duration-200 ease-out data-[shown]:opacity-10 data-[shown]:duration-150 dark:data-[shown]:opacity-[0.14]"
        style={{ y, height, backgroundColor: color }}
      />
      {children}
    </div>
  );
}

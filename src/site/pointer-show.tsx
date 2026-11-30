"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";
import { cn } from "@/lib/utils";
import { useDictionary, useLocale } from "@/site/i18n/context";

export type ShowText = string | { en: string; zh: string };

export type ShowTarget =
  | string
  | Element
  | { sel?: string | Element; text?: string; x?: number; y?: number; dx?: number; dy?: number };

export interface ShowMove {
  duration?: number;
  peak?: number;
  arc?: number;
  overshoot?: number;
  pace?: "reach" | "pass";
}

export interface ShowShake {
  strokes?: number;
  travel?: number;
  stroke?: number;
}

export type ShowTone = "plain" | "good" | "bad";

export interface Performer {
  stage: HTMLElement;
  layer: HTMLElement;
  x: number;
  y: number;
  caption(text: ShowText | null): void;
  note(text: ShowText | null, at?: ShowTarget, tone?: ShowTone, side?: "above" | "below"): void;
  each(draw: () => void): () => void;
  find(target: ShowTarget): Element | null;
  place(target: ShowTarget): Promise<void>;
  move(target: ShowTarget, options?: ShowMove): Promise<void>;
  rest(ms: number): Promise<void>;
  ghost(visible: boolean): void;
  spot(target: ShowTarget, dx?: number, dy?: number): ShowTarget;
  trace(duration: number, at: (t: number) => { x: number; y: number }): Promise<void>;
  press(): void;
  release(): void;
  click(target?: ShowTarget, options?: ShowMove): Promise<void>;
  menu(target?: ShowTarget, options?: ShowMove): Promise<void>;
  shake(options?: ShowShake): Promise<void>;
  key(key: string): void;
  until(test: () => unknown, timeout?: number): Promise<boolean>;
  away(): Promise<void>;
}

export type PointerShowScript = (p: Performer) => Promise<void>;

export interface PointerShowModule {
  default: PointerShowScript;
  auto?: boolean;
  touch?: boolean;
}

const POINTER = 7001;
const STOP = Symbol("stop");
const TRAIL = 10;
const FOCUSABLE =
  'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
const PRESSABLE =
  'button, a, label, summary, [role="menuitem"], [role="tab"], [role="option"], [role="switch"], [role="button"]';

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function ancestor(a: Element, b: Element) {
  let n: Element | null = a;
  while (n && !n.contains(b)) n = n.parentElement;
  return n;
}

function layer() {
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("data-pointer-show", "");
  root.className =
    "pointer-events-none fixed top-0 left-0 z-[2147483000] size-0 opacity-0 transition-opacity duration-200";
  const dots: HTMLElement[] = [];
  for (let i = 0; i < TRAIL; i++) {
    const dot = document.createElement("span");
    dot.className = "absolute top-0 left-0 size-[3px] rounded-[1px] bg-brand opacity-0";
    root.append(dot);
    dots.push(dot);
  }
  const ghost = document.createElement("span");
  ghost.className = "absolute top-0 left-0 block";
  ghost.innerHTML =
    '<span class="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-brand/25"></span>' +
    '<span data-ring class="absolute -top-2.5 -left-2.5 size-5 rounded-full border-[1.5px] border-brand opacity-0"></span>' +
    '<svg width="20" height="22" viewBox="0 0 20 22" class="absolute -top-px -left-px overflow-visible"><path d="M2 1.5V17.2L6.3 13.4L9.2 20.1L12 18.9L9.2 12.4H14.9Z" fill="var(--foreground)" stroke="var(--background)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  root.append(ghost);
  document.body.append(root);
  return { root, ghost, dots, ring: ghost.querySelector<HTMLElement>("[data-ring]") };
}

class Show implements Performer {
  x = 0;
  y = 0;
  private buttons = 0;
  private shown = false;
  private last: Element | null = null;
  private capture: Element | null = null;
  private downOn: Element | null = null;
  private turn = 0;
  private raf = 0;
  private marks: { x: number; y: number; at: number }[] = [];
  private view = layer();
  private drawers = new Set<() => void>();
  private pin: { el: HTMLElement; at: ShowTarget | undefined; below: boolean } | null = null;
  readonly layer = this.view.root;
  private native = {
    set: Element.prototype.setPointerCapture,
    release: Element.prototype.releasePointerCapture,
    has: Element.prototype.hasPointerCapture,
  };
  stopped = false;
  paused = false;

  constructor(
    readonly stage: HTMLElement,
    private chip: Element | null,
    private say: (text: string | null) => void,
    private zh: boolean,
  ) {
    const show = this;
    const native = this.native;
    Element.prototype.setPointerCapture = function (id: number) {
      if (id !== POINTER) return native.set.call(this, id);
      show.capture = this;
      this.dispatchEvent(new PointerEvent("gotpointercapture", { pointerId: POINTER, bubbles: true }));
    };
    Element.prototype.releasePointerCapture = function (id: number) {
      if (id !== POINTER) return native.release.call(this, id);
      show.drop();
    };
    Element.prototype.hasPointerCapture = function (id: number) {
      if (id !== POINTER) return native.has.call(this, id);
      return show.capture === this;
    };
  }

  private drop() {
    const held = this.capture;
    this.capture = null;
    held?.dispatchEvent(new PointerEvent("lostpointercapture", { pointerId: POINTER, bubbles: true }));
  }

  private words(text: ShowText) {
    return typeof text === "string" ? text : this.zh ? text.zh : text.en;
  }

  caption(text: ShowText | null) {
    this.say(text == null ? null : this.words(text));
  }

  note(text: ShowText | null, at?: ShowTarget, tone: ShowTone = "plain", side: "above" | "below" = "above") {
    const old = this.pin;
    this.pin = null;
    if (old) {
      old.el.style.opacity = "0";
      setTimeout(() => old.el.remove(), 200);
    }
    if (text == null) return;
    const el = document.createElement("span");
    el.className = cn(
      "absolute top-0 left-0 inline-flex h-6 items-center rounded-full border px-2 text-xs font-medium whitespace-nowrap opacity-0 shadow-sm transition-opacity duration-200",
      tone === "good" && "border-success/30 bg-success-soft text-success-strong",
      tone === "bad" && "border-destructive/30 bg-destructive-soft text-destructive-strong",
      tone === "plain" && "border-border bg-popover text-foreground",
    );
    el.textContent = this.words(text);
    this.view.root.append(el);
    this.pin = { el, at, below: side === "below" };
    this.settle();
    requestAnimationFrame(() => {
      el.style.opacity = "1";
    });
  }

  private settle() {
    const pin = this.pin;
    if (!pin) return;
    const target = pin.at === undefined ? null : this.find(pin.at);
    const w = pin.el.offsetWidth;
    let x = this.x + 16;
    let y = this.y - 34;
    if (target) {
      const r = target.getBoundingClientRect();
      x = r.left + r.width / 2 - w / 2;
      y = pin.below ? r.bottom + 8 : r.top - 32;
    }
    x = Math.min(window.innerWidth - w - 8, Math.max(8, x));
    y = Math.max(8, y);
    pin.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  each(draw: () => void) {
    this.drawers.add(draw);
    return () => {
      this.drawers.delete(draw);
    };
  }

  find(target: ShowTarget) {
    if (target instanceof Element) return target;
    const spec = typeof target === "string" ? { sel: target } : target;
    if (spec.sel instanceof Element) return spec.sel;
    if (!spec.sel && !spec.text) return this.stage;
    const sel = spec.sel ?? PRESSABLE;
    for (const scope of [this.stage, document.body]) {
      for (const el of scope.querySelectorAll(sel)) {
        if (el.closest("[data-pointer-show], [data-show-play]") || !visible(el)) continue;
        if (spec.text && !(el.textContent ?? "").includes(spec.text)) continue;
        return el;
      }
    }
    return null;
  }

  private point(target: ShowTarget, fallback?: { x: number; y: number }) {
    const el = this.find(target);
    if (!el) return fallback ?? { x: this.x, y: this.y };
    const spec = typeof target === "object" && !(target instanceof Element) ? target : {};
    const r = el.getBoundingClientRect();
    return {
      x: r.left + r.width * (spec.x ?? 0.5) + (spec.dx ?? 0),
      y: r.top + r.height * (spec.y ?? 0.5) + (spec.dy ?? 0),
    };
  }

  private fire(el: Element, type: string, extra: MouseEventInit = {}, bubbles = true) {
    const pointer = type.startsWith("pointer");
    const init: PointerEventInit = {
      bubbles,
      cancelable: bubbles,
      composed: true,
      view: window,
      clientX: this.x,
      clientY: this.y,
      screenX: this.x + window.screenX,
      screenY: this.y + window.screenY,
      buttons: this.buttons,
      button: pointer && !/down|up/.test(type) ? -1 : 0,
      ...extra,
    };
    if (!pointer) return el.dispatchEvent(new MouseEvent(type, init));
    return el.dispatchEvent(
      new PointerEvent(type, {
        ...init,
        pointerId: POINTER,
        pointerType: "mouse",
        isPrimary: true,
        width: 1,
        height: 1,
        pressure: this.buttons ? 0.5 : 0,
      }),
    );
  }

  private cross(to: Element | null) {
    const from = this.last?.isConnected ? this.last : null;
    if (from) {
      this.fire(from, "pointerout", { relatedTarget: to });
      this.fire(from, "mouseout", { relatedTarget: to });
      for (let n: Element | null = from; n && !(to && n.contains(to)); n = n.parentElement) {
        this.fire(n, "pointerleave", { relatedTarget: to }, false);
        this.fire(n, "mouseleave", { relatedTarget: to }, false);
      }
    }
    if (to) {
      this.fire(to, "pointerover", { relatedTarget: from });
      this.fire(to, "mouseover", { relatedTarget: from });
      const chain: Element[] = [];
      for (let n: Element | null = to; n && !(from && n.contains(from)); n = n.parentElement) chain.push(n);
      for (const n of chain.reverse()) {
        this.fire(n, "pointerenter", { relatedTarget: from }, false);
        this.fire(n, "mouseenter", { relatedTarget: from }, false);
      }
    }
    this.last = to;
  }

  private under() {
    for (const el of document.elementsFromPoint(this.x, this.y)) {
      if (this.chip?.contains(el)) continue;
      return el;
    }
    return null;
  }

  private draw() {
    const { ghost, dots } = this.view;
    ghost.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
    const now = performance.now();
    const head = this.marks[this.marks.length - 1];
    if (!head || now - head.at > 22) {
      this.marks.push({ x: this.x, y: this.y, at: now });
      if (this.marks.length > TRAIL) this.marks.shift();
    }
    for (let i = 0; i < TRAIL; i++) {
      const mark = this.marks[i];
      const age = mark ? now - mark.at : 999;
      dots[i].style.opacity = mark && age < 320 ? String(0.55 * (1 - age / 320)) : "0";
      if (mark) dots[i].style.transform = `translate3d(${mark.x - 1.5}px, ${mark.y - 1.5}px, 0)`;
    }
  }

  private at(x: number, y: number) {
    const mx = x - this.x;
    const my = y - this.y;
    this.x = x;
    this.y = y;
    this.draw();
    const el = this.capture?.isConnected ? this.capture : this.under();
    if (!el) return;
    if (el !== this.last) this.cross(el);
    const moved = { movementX: mx, movementY: my };
    this.fire(el, "pointermove", moved);
    this.fire(el, "mousemove", moved);
  }

  private frames(duration: number, step: (t: number) => void) {
    return new Promise<void>((resolve, reject) => {
      let elapsed = 0;
      let prev = performance.now();
      const tick = (now: number) => {
        if (this.stopped) return reject(STOP);
        const dt = Math.min(50, Math.max(0, now - prev));
        prev = now;
        if (!this.paused) {
          elapsed += dt;
          const t = duration <= 0 ? 1 : Math.min(1, elapsed / duration);
          step(t);
          this.settle();
          for (const draw of this.drawers) draw();
          if (t >= 1) return resolve();
        }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    });
  }

  private reveal(target: ShowTarget) {
    const at = this.point(target);
    if (at.y > 60 && at.y < window.innerHeight - 60) return;
    window.scrollBy(0, at.y - window.innerHeight / 2);
  }

  async place(target: ShowTarget) {
    this.reveal(target);
    const to = this.point(target);
    this.x = to.x;
    this.y = to.y;
    this.marks = [];
    this.last = null;
    this.shown = true;
    this.view.root.style.opacity = "1";
    this.draw();
    await this.frames(120, () => {});
    this.at(to.x, to.y);
  }

  async move(target: ShowTarget, options: ShowMove = {}) {
    if (!this.shown) await this.place({ x: 0.5, y: 0.5 });
    this.reveal(target);
    const from = { x: this.x, y: this.y };
    const first = this.point(target);
    const far = Math.hypot(first.x - from.x, first.y - from.y);
    const pass = options.pace === "pass";
    const duration =
      options.duration ??
      (options.peak
        ? (((pass ? 1 : 1.875) * far) / options.peak) * 1000
        : Math.min(900, Math.max(200, 170 + 110 * Math.log2(1 + far / 30))));
    const bend = (options.arc ?? 0.06) * far * (this.turn++ % 2 ? 1 : -1);
    const past = options.overshoot ?? 0;
    await this.frames(duration, (t) => {
      const to = this.point(target, first);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy) || 1;
      const ex = to.x + (past * dx) / len;
      const ey = to.y + (past * dy) / len;
      const cx = (from.x + ex) / 2 - (dy / len) * bend;
      const cy = (from.y + ey) / 2 + (dx / len) * bend;
      const s = pass ? t : t * t * t * (10 + t * (-15 + 6 * t));
      const u = 1 - s;
      this.at(u * u * from.x + 2 * u * s * cx + s * s * ex, u * u * from.y + 2 * u * s * cy + s * s * ey);
    });
    if (past) await this.move(target, { duration: 160, arc: 0 });
  }

  rest(ms: number) {
    return this.frames(ms, () => {});
  }

  ghost(visible: boolean) {
    this.view.ghost.style.opacity = visible ? "1" : "0";
    for (const dot of this.view.dots) dot.style.visibility = visible ? "visible" : "hidden";
  }

  spot(target: ShowTarget, dx = 0, dy = 0): ShowTarget {
    const at = this.point(target);
    const s = this.stage.getBoundingClientRect();
    return { x: (at.x + dx - s.left) / s.width, y: (at.y + dy - s.top) / s.height };
  }

  trace(duration: number, at: (t: number) => { x: number; y: number }) {
    return this.frames(duration, (t) => {
      const next = at(t);
      this.at(next.x, next.y);
    });
  }

  private pulse() {
    this.view.ring?.animate(
      [
        { opacity: 0.9, transform: "scale(0.6)" },
        { opacity: 0, transform: "scale(1.9)" },
      ],
      { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }

  private down(button: number) {
    const el = this.under();
    if (!el) return;
    this.buttons = button === 2 ? 2 : 1;
    this.downOn = el;
    this.pulse();
    this.fire(el, "pointerdown", { button });
    const go = this.fire(el, "mousedown", { button, detail: 1 });
    if (!go || button !== 0) return;
    const focus = el.closest(FOCUSABLE);
    if (focus instanceof HTMLElement) focus.focus({ preventScroll: true });
  }

  private lift(button: number) {
    const el = this.capture?.isConnected ? this.capture : this.under();
    this.buttons = 0;
    if (el) {
      this.fire(el, "pointerup", { button });
      this.fire(el, "mouseup", { button, detail: 1 });
    }
    if (this.capture) this.drop();
    const now = this.under();
    const from = this.downOn;
    this.downOn = null;
    if (button === 0 && from?.isConnected && now) {
      const shared = ancestor(from, now);
      if (shared) this.fire(shared, "click", { button: 0, detail: 1 });
    }
    if (now !== this.last) this.cross(now);
  }

  press() {
    this.down(0);
  }

  release() {
    this.lift(0);
  }

  async click(target?: ShowTarget, options?: ShowMove) {
    if (target !== undefined) await this.move(target, options);
    await this.rest(90);
    this.down(0);
    await this.rest(70);
    this.lift(0);
  }

  async menu(target?: ShowTarget, options?: ShowMove) {
    if (target !== undefined) await this.move(target, options);
    await this.rest(90);
    this.down(2);
    const el = this.under();
    if (el) this.fire(el, "contextmenu", { button: 2, buttons: 2 });
    await this.rest(70);
    this.lift(2);
  }

  async shake({ strokes = 6, travel = 70, stroke = 110 }: ShowShake = {}) {
    const x0 = this.x;
    const y0 = this.y;
    for (let i = 0; i < strokes; i++) {
      const from = this.x;
      const to = x0 + (i % 2 ? -travel / 2 : travel / 2);
      await this.frames(stroke, (t) =>
        this.at(from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * t)), y0 + (i % 2 ? 3 : -3) * t),
      );
    }
    const from = this.x;
    await this.frames(140, (t) => this.at(from + (x0 - from) * t, y0));
  }

  key(key: string) {
    const el = document.activeElement ?? document.body;
    const init = { key, code: key, bubbles: true, cancelable: true, composed: true };
    el.dispatchEvent(new KeyboardEvent("keydown", init));
    el.dispatchEvent(new KeyboardEvent("keyup", init));
  }

  async until(test: () => unknown, timeout = 2000) {
    let waited = 0;
    while (waited < timeout) {
      if (test()) return true;
      await this.rest(50);
      waited += 50;
    }
    return Boolean(test());
  }

  private quit() {
    if (this.buttons) this.lift(0);
    const from = this.last?.isConnected ? this.last : null;
    this.last = null;
    if (!from) return;
    this.fire(from, "pointerout", { relatedTarget: null });
    this.fire(from, "mouseout", { relatedTarget: null });
    for (let n: Element | null = from; n; n = n.parentElement) {
      this.fire(n, "pointerleave", { relatedTarget: null }, false);
      this.fire(n, "mouseleave", { relatedTarget: null }, false);
    }
  }

  async away() {
    this.quit();
    this.shown = false;
    this.view.root.style.opacity = "0";
    await this.frames(200, () => {});
  }

  resync() {
    this.quit();
  }

  end() {
    this.stopped = true;
    this.drawers.clear();
    this.note(null);
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.stage.contains(focused)) focused.blur();
    cancelAnimationFrame(this.raf);
    this.quit();
    Element.prototype.setPointerCapture = this.native.set;
    Element.prototype.releasePointerCapture = this.native.release;
    Element.prototype.hasPointerCapture = this.native.has;
    const root = this.view.root;
    root.style.opacity = "0";
    setTimeout(() => root.remove(), 220);
  }
}

const played = new Set<string>();

export function PointerShow({
  id,
  load,
  children,
}: {
  id: string;
  load: () => Promise<PointerShowModule>;
  children: (run: number) => ReactNode;
}) {
  const t = useDictionary().show;
  const locale = useLocale();
  const marker = useRef<HTMLSpanElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const live = useRef<Show | null>(null);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [line, setLine] = useState<string | null>(null);
  const [staged, setStaged] = useState(false);
  const [driven, setDriven] = useState(false);
  const used = useRef(false);

  const stop = useCallback(() => {
    const show = live.current;
    if (!show) return;
    live.current = null;
    show.end();
    setLine(null);
    setPhase("done");
  }, []);

  const play = useCallback(async () => {
    const stage = marker.current?.parentElement;
    if (!stage || live.current) return;
    played.add(id);
    setPhase("playing");
    if (used.current) {
      setRun((n) => n + 1);
      await new Promise((r) => setTimeout(r, 450));
    }
    used.current = true;
    let mod: PointerShowModule;
    try {
      mod = await load();
    } catch {
      setPhase("idle");
      return;
    }
    if (live.current || !stage.isConnected) return;
    const show = new Show(stage, chip.current, setLine, locale === "zh");
    live.current = show;
    try {
      await mod.default(show);
      await show.away();
    } catch (error) {
      if (error !== STOP) console.error(error);
    }
    if (live.current === show) stop();
  }, [id, load, locale, stop]);

  useEffect(() => {
    const stage = marker.current?.parentElement;
    if (!stage || stage.closest("[inert]")) return;
    setStaged(true);
    setDriven(navigator.webdriver);
    return () => {
      live.current?.end();
      live.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const stage = marker.current?.parentElement;
    if (!stage) return;
    const began = performance.now();
    let travelled = 0;
    let resume = 0;
    let px = Number.NaN;
    let py = Number.NaN;
    const inside = (x: number, y: number, el: Element, pad = 0) => {
      const r = el.getBoundingClientRect();
      return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
    };
    const onMove = (e: PointerEvent) => {
      if (!e.isTrusted || e.pointerType === "touch") return;
      const show = live.current;
      if (!show) return;
      if (!Number.isNaN(px)) travelled += Math.hypot(e.clientX - px, e.clientY - py);
      px = e.clientX;
      py = e.clientY;
      if (chip.current && inside(e.clientX, e.clientY, chip.current, 24)) {
        travelled = 0;
        return;
      }
      if (inside(e.clientX, e.clientY, stage)) {
        if (performance.now() - began > 400 && travelled > 8) stop();
        return;
      }
      show.paused = true;
      clearTimeout(resume);
      resume = window.setTimeout(() => {
        travelled = 0;
        show.resync();
        show.paused = false;
      }, 600);
    };
    const onDown = (e: Event) => {
      if (e.isTrusted) stop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.isTrusted && e.key === "Escape") stop();
    };
    const onHide = () => {
      if (document.visibilityState !== "visible") stop();
    };
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry && entry.intersectionRatio < 0.3) stop();
      },
      { threshold: [0, 0.3] },
    );
    seen.observe(stage);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("touchstart", onDown, true);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(resume);
      seen.disconnect();
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("touchstart", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [phase, stop]);

  useEffect(() => {
    if (!staged || played.has(id)) return;
    const stage = marker.current?.parentElement;
    if (!stage || navigator.webdriver) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    let cancelled = false;
    let over = false;
    const enter = () => {
      over = true;
    };
    const leave = () => {
      over = false;
    };
    stage.addEventListener("pointerenter", enter);
    stage.addEventListener("pointerleave", leave);
    const seen = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (!entry || entry.intersectionRatio < 0.7) return;
        timer = window.setTimeout(async () => {
          if (cancelled || played.has(id) || over || document.visibilityState !== "visible") return;
          const focused = document.activeElement;
          if (focused && focused !== document.body && !stage.contains(focused)) return;
          const mod = await load().catch(() => null);
          if (cancelled || !mod || mod.auto === false || played.has(id) || over) return;
          play();
        }, 700);
      },
      { threshold: [0, 0.7] },
    );
    seen.observe(stage);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      seen.disconnect();
      stage.removeEventListener("pointerenter", enter);
      stage.removeEventListener("pointerleave", leave);
    };
  }, [staged, id, load, play]);

  const playing = phase === "playing";
  return (
    <>
      {children(run)}
      <span ref={marker} hidden data-show={id} />
      {staged ? (
        <button
          ref={chip}
          type="button"
          data-show-play={phase}
          onClick={() => (playing ? stop() : play())}
          className={cn(
            "absolute bottom-3 left-3 z-20 inline-flex h-8 max-w-[calc(100%-1.5rem)] cursor-default items-center gap-2 rounded-full border border-border bg-popover ps-2.5 pe-3 text-start text-[13px] text-foreground shadow-sm outline-none",
            "transition-[background-color,box-shadow] duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
            driven && "opacity-0",
          )}
        >
          <MorphIcon
            shapes={morphIcons.playPause}
            shape={playing ? "pause" : "play"}
            size={14}
            strokeWidth={2}
            className="shrink-0 text-brand"
          />
          <span aria-live="polite" className="overflow-x-clip text-ellipsis whitespace-nowrap">
            {playing ? (line ?? t.playing) : phase === "done" ? t.again : t.watch}
          </span>
        </button>
      ) : null}
    </>
  );
}

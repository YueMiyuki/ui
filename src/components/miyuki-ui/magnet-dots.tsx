"use client";

import { useReducedMotion } from "motion/react";
import { type ComponentProps, useEffect, useRef } from "react";
import { cssVar, onThemeChange, toRgba } from "@/components/miyuki-ui/lib/color";
import { cn } from "@/lib/utils";

export interface MagnetDotsProps extends ComponentProps<"div"> {
  gap?: number;
  dotSize?: number;
  radius?: number;
  strength?: number;
  color?: string;
  pullColor?: string;
  idle?: boolean;
  lattice?: "triangle" | "square";
}

const NIGHT = "--miyuki-magnet-dots-night";
const K = 190;
const C = 15;
const SWELL = 2.4;
const STEP = 1 / 120;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (x: number) => x * x * (3 - 2 * x);

function pull(u: number) {
  if (u <= 0 || u >= 1) return 0;
  return u < 1 / 3 ? ease(u * 3) : 1 - ease((u - 1 / 3) * 1.5);
}

function rgba(value: string, alpha: number, el: Element) {
  const [r, g, b, a] = toRgba(value, el);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${(a * alpha).toFixed(3)})`;
}

function sprite(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.max(2, Math.ceil(size));
  const g = canvas.getContext("2d");
  if (g) paint(g, canvas.width);
  return canvas;
}

export function MagnetDots({
  gap = 22,
  dotSize = 1.5,
  radius = 160,
  strength = 0.5,
  color = "var(--foreground)",
  pullColor = "var(--brand)",
  idle = true,
  lattice = "triangle",
  className,
  children,
  ...props
}: MagnetDotsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion() === true;

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = canvas?.parentElement?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !root || !ctx) return;

    const step = Math.max(6, gap);
    const r = clamp(dotSize, 0.4, step / 3);
    const reach = Math.max(step * 2, radius);
    const power = clamp(strength, 0, 1);
    const reach2 = reach * reach;
    const most = 0.2 * reach * power;
    const still = reduce;
    const wander = idle && !still;
    const half = lattice === "square" ? 0 : step / 2;
    const rowStep = lattice === "square" ? step : (step * Math.sqrt(3)) / 2;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let x0 = 0;
    let y0 = 0;
    let count = 0;
    let hx = new Float32Array(0);
    let hy = new Float32Array(0);
    let dx = new Float32Array(0);
    let dy = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let lit = new Float32Array(0);

    let night = false;
    let baseAlpha = 0.24;
    let rest: HTMLCanvasElement | null = null;
    let ink: HTMLCanvasElement | null = null;
    let water: HTMLCanvasElement | null = null;
    let halo: HTMLCanvasElement | null = null;

    const magnet = { x: 0, y: 0, on: 0, hand: 1 };
    const hand = { x: 0, y: 0, inside: false };
    let clock = 9.7;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let onScreen = true;
    let prev: [number, number, number, number] | null = null;

    const path = (t: number) => ({
      x: w * (0.5 + 0.3 * Math.sin(t * 0.11 + 0.6) + 0.06 * Math.sin(t * 0.29 + 2.1)),
      y: h * (0.5 + 0.28 * Math.sin(t * 0.083 + 1.9) + 0.07 * Math.sin(t * 0.23 + 0.3)),
    });

    const paintSprites = () => {
      night = cssVar(NIGHT, canvas) === "1";
      baseAlpha = night ? 0.2 : 0.24;
      const big = r * SWELL;
      const disc = (fill: string, radiusPx: number) =>
        sprite((radiusPx * 2 + 2) * dpr, (g, s) => {
          g.fillStyle = rgba(fill, 1, canvas);
          g.beginPath();
          g.arc(s / 2, s / 2, radiusPx * dpr, 0, Math.PI * 2);
          g.fill();
        });
      rest = disc(color, r);
      ink = disc(color, big);
      water = disc(night ? `color-mix(in oklab, ${pullColor} 70%, white)` : pullColor, big);
      const glow = Math.max(step * 0.7, big * 4);
      halo = sprite(glow * 2 * dpr, (g, s) => {
        const c = s / 2;
        const gradient = g.createRadialGradient(c, c, 0, c, c, c);
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          gradient.addColorStop(t, rgba(pullColor, k === 6 ? 0 : Math.exp(-t * t * 5), canvas));
        }
        g.fillStyle = gradient;
        g.fillRect(0, 0, s, s);
      });
    };

    const layout = () => {
      cols = Math.max(1, Math.floor((w - half) / step) + 1);
      rows = Math.max(1, Math.floor(h / rowStep) + 1);
      x0 = (w - (cols - 1) * step - half) / 2;
      y0 = (h - (rows - 1) * rowStep) / 2;
      count = cols * rows;
      hx = new Float32Array(count);
      hy = new Float32Array(count);
      dx = new Float32Array(count);
      dy = new Float32Array(count);
      vx = new Float32Array(count);
      vy = new Float32Array(count);
      lit = new Float32Array(count);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const n = j * cols + i;
          hx[n] = x0 + i * step + (j % 2 === 1 ? half : 0);
          hy[n] = y0 + j * rowStep;
        }
      }
    };

    const drawDot = (n: number) => {
      if (!rest || !ink || !water) return;
      const x = (hx[n] + dx[n]) * dpr;
      const y = (hy[n] + dy[n]) * dpr;
      const g = lit[n];
      if (g < 0.01) {
        const s = rest.width;
        ctx.globalAlpha = baseAlpha;
        ctx.drawImage(rest, Math.round(x - s / 2), Math.round(y - s / 2));
        return;
      }
      const grow = still ? 1 : 1 + (SWELL - 1) * g;
      const s = (ink.width * grow) / SWELL;
      if (g < 0.99) {
        ctx.globalAlpha = baseAlpha * (1 - g);
        ctx.drawImage(ink, x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = (night ? 0.95 : 0.85) * g;
      ctx.drawImage(water, x - s / 2, y - s / 2, s, s);
    };

    const drawHalos = (i0: number, i1: number, j0: number, j1: number) => {
      if (!night || !halo) return;
      ctx.globalCompositeOperation = "lighter";
      const s = halo.width;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const n = j * cols + i;
          const g = lit[n];
          if (g < 0.05) continue;
          ctx.globalAlpha = g * g * 0.22;
          ctx.drawImage(halo, (hx[n] + dx[n]) * dpr - s / 2, (hy[n] + dy[n]) * dpr - s / 2);
        }
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const paintRange = (i0: number, i1: number, j0: number, j1: number) => {
      drawHalos(i0, i1, j0, j1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) drawDot(j * cols + i);
      ctx.globalAlpha = 1;
    };

    const paintAll = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      paintRange(0, cols - 1, 0, rows - 1);
      prev = null;
    };

    const update = (dt: number) => {
      if (wander || hand.inside) clock += dt;
      if (hand.inside) {
        magnet.hand = Math.min(1, magnet.hand + dt / 0.45);
        const rate = still ? 60 : 3 + 22 * magnet.hand * magnet.hand;
        const k = 1 - Math.exp(-dt * rate);
        magnet.x += (hand.x - magnet.x) * k;
        magnet.y += (hand.y - magnet.y) * k;
      } else if (wander) {
        const p = path(clock);
        const k = 1 - Math.exp(-dt * 1.2);
        magnet.x += (p.x - magnet.x) * k;
        magnet.y += (p.y - magnet.y) * k;
      }
      const target = hand.inside ? 1 : wander ? 0.85 : 0;
      magnet.on += (target - magnet.on) * (1 - Math.exp(-dt * (target > magnet.on ? 4 : 2.5)));
      if (Math.abs(target - magnet.on) < 0.001) magnet.on = target;
    };

    const physics = (dt: number) => {
      const on = magnet.on;
      const mx = magnet.x;
      const my = magnet.y;
      for (let n = 0; n < count; n++) {
        let tx = 0;
        let ty = 0;
        let near = 0;
        if (on > 0.001) {
          const ex = mx - hx[n];
          const ey = my - hy[n];
          if (ex > -reach && ex < reach && ey > -reach && ey < reach) {
            const d2 = ex * ex + ey * ey;
            if (d2 < reach2) {
              const d = Math.sqrt(d2);
              const u = d / reach;
              if (still) near = on * (1 - u * u) ** 2;
              else if (d > 1e-3) {
                const m = (on * most * pull(u)) / d;
                tx = ex * m;
                ty = ey * m;
              }
            }
          }
        }
        if (still) {
          dx[n] = 0;
          dy[n] = 0;
          lit[n] = near;
          continue;
        }
        if (tx === 0 && ty === 0 && dx[n] === 0 && dy[n] === 0 && vx[n] === 0 && vy[n] === 0) {
          lit[n] = 0;
          continue;
        }
        vx[n] += (K * (tx - dx[n]) - C * vx[n]) * dt;
        vy[n] += (K * (ty - dy[n]) - C * vy[n]) * dt;
        dx[n] += vx[n] * dt;
        dy[n] += vy[n] * dt;
        if (
          tx === 0 &&
          ty === 0 &&
          Math.abs(dx[n]) < 0.02 &&
          Math.abs(dy[n]) < 0.02 &&
          Math.abs(vx[n]) < 0.05 &&
          Math.abs(vy[n]) < 0.05
        ) {
          dx[n] = 0;
          dy[n] = 0;
          vx[n] = 0;
          vy[n] = 0;
        }
        lit[n] = most > 0 ? clamp((Math.hypot(dx[n], dy[n]) / most) ** 1.8 * 1.15, 0, 1) : 0;
      }
    };

    const frame = (t: number) => {
      raf = 0;
      const dt = last ? clamp((t - last) / 1000, 0, 0.05) : 1 / 60;
      last = t;
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        update(STEP);
        physics(STEP);
        acc -= STEP;
        guard++;
      }
      if (guard === 8) acc = 0;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let busy = false;
      for (let n = 0; n < count; n++) {
        if (lit[n] === 0 && dx[n] === 0 && dy[n] === 0 && vx[n] === 0) continue;
        busy = true;
        if (hx[n] < minX) minX = hx[n];
        if (hx[n] > maxX) maxX = hx[n];
        if (hy[n] < minY) minY = hy[n];
        if (hy[n] > maxY) maxY = hy[n];
      }
      if (magnet.on > 0.001) {
        busy = true;
        minX = Math.min(minX, magnet.x - reach);
        maxX = Math.max(maxX, magnet.x + reach);
        minY = Math.min(minY, magnet.y - reach);
        maxY = Math.max(maxY, magnet.y + reach);
      }
      const margin = most + r * SWELL + (night ? Math.max(step * 0.7, r * SWELL * 4) : 0) + step;
      let box: [number, number, number, number] | null = busy
        ? [minX - margin, minY - margin, maxX + margin, maxY + margin]
        : null;
      if (prev) {
        box = box
          ? [Math.min(box[0], prev[0]), Math.min(box[1], prev[1]), Math.max(box[2], prev[2]), Math.max(box[3], prev[3])]
          : prev;
      }
      if (box) {
        const left = clamp(Math.floor(box[0] * dpr), 0, canvas.width);
        const right = clamp(Math.ceil(box[2] * dpr), 0, canvas.width);
        const top = clamp(Math.floor(box[1] * dpr), 0, canvas.height);
        const bottom = clamp(Math.ceil(box[3] * dpr), 0, canvas.height);
        if (right > left && bottom > top) {
          const pad = r + 2;
          const i0 = clamp(Math.floor((left / dpr - pad - x0 - half) / step), 0, cols - 1);
          const i1 = clamp(Math.ceil((right / dpr + pad - x0) / step), 0, cols - 1);
          const j0 = clamp(Math.floor((top / dpr - pad - y0) / rowStep), 0, rows - 1);
          const j1 = clamp(Math.ceil((bottom / dpr + pad - y0) / rowStep), 0, rows - 1);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(left, top, right - left, bottom - top);
          ctx.save();
          ctx.beginPath();
          ctx.rect(left, top, right - left, bottom - top);
          ctx.clip();
          paintRange(i0, i1, j0, j1);
          ctx.restore();
        }
      }
      prev = busy ? [minX - margin, minY - margin, maxX + margin, maxY + margin] : null;

      const moving = hand.inside || wander || magnet.on > 0 || busy;
      if (moving) schedule();
    };

    const schedule = () => {
      if (raf || !onScreen || document.hidden || w === 0) return;
      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (!onScreen || document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        acc = 0;
        return;
      }
      last = 0;
      schedule();
    };

    const resize = () => {
      const nw = canvas.clientWidth;
      const nh = canvas.clientHeight;
      const nd = Math.min(2, window.devicePixelRatio || 1);
      if (nw === w && nh === h && nd === dpr) return;
      const first = w === 0;
      w = nw;
      h = nh;
      dpr = nd;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      paintSprites();
      layout();
      if (first) {
        const p = path(clock);
        magnet.x = p.x;
        magnet.y = p.y;
        magnet.on = wander ? 0.85 : 0;
        if (wander) {
          for (let i = 0; i < 90; i++) physics(1 / 60);
        }
      }
      paintAll();
      schedule();
    };

    const local = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const kx = box.width > 0 ? canvas.clientWidth / box.width : 1;
      const ky = box.height > 0 ? canvas.clientHeight / box.height : 1;
      return { x: (event.clientX - box.left) * kx, y: (event.clientY - box.top) * ky };
    };

    const onMove = (event: PointerEvent) => {
      const p = local(event);
      hand.x = p.x;
      hand.y = p.y;
      if (!hand.inside) {
        hand.inside = true;
        magnet.hand = 0;
        if (magnet.on < 0.01) {
          magnet.x = p.x;
          magnet.y = p.y;
        }
      }
      schedule();
    };

    const onLeave = (event: PointerEvent) => {
      if (event.type !== "pointerleave" && event.pointerType === "mouse") return;
      hand.inside = false;
      if (!wander) magnet.hand = 1;
      schedule();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
      sync();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    const offTheme = onThemeChange(() => {
      paintSprites();
      paintAll();
      schedule();
    }, canvas);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerup", onLeave);
    root.addEventListener("pointercancel", onLeave);
    resize();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      offTheme();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerup", onLeave);
      root.removeEventListener("pointercancel", onLeave);
    };
  }, [gap, dotSize, radius, strength, color, pullColor, idle, lattice, reduce]);

  return (
    <div
      {...props}
      className={cn(
        "relative isolate overflow-hidden",
        "[--miyuki-magnet-dots-night:0] dark:[--miyuki-magnet-dots-night:1]",
        className,
      )}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <canvas ref={canvasRef} className="block size-full" />
      </div>
      {children}
    </div>
  );
}

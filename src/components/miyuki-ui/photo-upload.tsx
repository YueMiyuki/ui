"use client";

import { ImageUp } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ComponentProps, type RefObject, useEffect, useRef, useState } from "react";
import {
  Button as AriaButton,
  ProgressBar as AriaProgressBar,
  DropZone,
  type DropZoneProps,
  FileTrigger,
  isFileDropItem,
} from "react-aria-components";
import { CloseButton } from "@/components/miyuki-ui/close-button";
import { onThemeChange, toRgba } from "@/components/miyuki-ui/lib/color";
import { cn } from "@/lib/utils";

export interface PhotoUploadValue {
  file?: File;
  src?: string;
  name: string;
  size: number;
  width?: number;
  height?: number;
}

export type PhotoUploadStatus = "idle" | "uploading" | "done" | "error";

export interface PhotoUploadLabels {
  title?: string;
  dropping?: string;
  or?: string;
  browse?: string;
  limit?: (size: string) => string;
  progress?: (name: string) => string;
  sent?: (sent: string, total: string) => string;
  left?: (time: string) => string;
  uploaded?: string;
  failed?: string;
  retry?: string;
  remove?: string;
  tooLarge?: (size: string) => string;
  notAccepted?: string;
}

export interface PhotoUploadProps extends Omit<ComponentProps<"div">, "children" | "onSelect"> {
  value?: PhotoUploadValue | null;
  progress?: number;
  status?: PhotoUploadStatus;
  speed?: number;
  onSelect?: (file: File) => void;
  onRemove?: () => void;
  onRetry?: () => void;
  accept?: string;
  maxSize?: number;
  formats?: string;
  passes?: number;
  alt?: string;
  labels?: PhotoUploadLabels;
}

const LABELS: Required<PhotoUploadLabels> = {
  title: "Drop a picture to upload",
  dropping: "Drop to upload",
  or: "or",
  browse: "browse",
  limit: (size) => `up to ${size}`,
  progress: (name) => `Uploading ${name}`,
  sent: (sent, total) => `${sent} of ${total}`,
  left: (time) => `${time} left`,
  uploaded: "Uploaded",
  failed: "Upload failed",
  retry: "Try again",
  remove: "Remove picture",
  tooLarge: (size) => `That picture is larger than ${size}`,
  notAccepted: "That type of file is not accepted",
};

type Rgb = [number, number, number];
type Kind = "dots" | "tones" | "colour" | "picture";

interface Live {
  src: string | null;
  goal: number;
  status: PhotoUploadStatus;
  passes: number;
  reduce: boolean;
}

interface Engine {
  set(next: Live): void;
  drag(on: boolean, x?: number, y?: number): void;
  destroy(): void;
}

const MB = 1024 * 1024;
const PITCH = 8;
const REACH = 90;
const CELLS = [12, 6, 4, 2];
const LEVELS = 5;
const TAU = Math.PI * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;
const IMAGE_EXT = /\.(heic|heif|avif|jpe?g|png|webp|gif|bmp|tiff?)$/;

const clock = () => performance.now();
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const threshold = (c: number, r: number) => (BAYER[(r & 3) * 4 + (c & 3)] + 0.5) / 16;
const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const css = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const pack = (r: number, g: number, b: number) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

const TAIL = (() => {
  let d = "";
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y < 4; y++) {
      if (1 - (x + 0.5) / 24 > threshold(x, y)) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
})();

function ladder(passes: number) {
  const n = clamp(Math.round(passes), 1, 8);
  const out: { kind: Kind; cell: number }[] = [];
  for (let i = 0; i < n - 1; i++) {
    const t = n === 2 ? 0 : i / (n - 2);
    const s = t * 3;
    const k = Math.min(2, Math.floor(s));
    const cell = Math.round(CELLS[k] + (CELLS[k + 1] - CELLS[k]) * (s - k));
    out.push({ kind: t < 0.5 ? "dots" : t < 5 / 6 ? "tones" : "colour", cell });
  }
  out.push({ kind: "picture", cell: 1 });
  return out;
}

function cover(iw: number, ih: number, tw: number, th: number) {
  const s = Math.max(tw / iw, th / ih);
  const sw = tw / s;
  const sh = th / s;
  return [(iw - sw) / 2, (ih - sh) / 2, sw, sh] as const;
}

function bytes(n: number, short = false) {
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < MB) return `${Math.round(n / 1024)} KB`;
  const v = (n / MB).toFixed(1);
  return `${short ? v.replace(/\.0$/, "") : v} MB`;
}

function sentOf(sent: number, total: number): [string, string] {
  if (total < MB) return [`${Math.round(sent / 1024)}`, `${Math.max(1, Math.round(total / 1024))} KB`];
  return [(sent / MB).toFixed(1), `${(total / MB).toFixed(1)} MB`];
}

function rateOf(r: number) {
  return r >= MB ? `${(r / MB).toFixed(1)} MB/s` : `${Math.max(1, Math.round(r / 1024))} KB/s`;
}

function timeOf(s: number) {
  return s < 60 ? `${Math.max(1, Math.ceil(s))} s` : `${Math.ceil(s / 60)} min`;
}

function accepts(file: File, rules: string[]) {
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase() || (IMAGE_EXT.test(name) ? "image/unknown" : "");
  return rules.some((rule) => {
    const r = rule.toLowerCase();
    if (r.startsWith(".")) return name.endsWith(r);
    if (r.endsWith("/*")) return type.startsWith(r.slice(0, -1));
    return type === r;
  });
}

function createEngine(
  canvas: HTMLCanvasElement,
  bar: RefObject<HTMLElement | null>,
  hooks: { left: () => void; natural: (width: number, height: number) => void },
): Engine {
  const ctx = canvas.getContext("2d");
  let live: Live = { src: null, goal: 0, status: "idle", passes: 5, reduce: false };
  let fresh = true;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let W = 0;
  let H = 0;
  let ink: Rgb = [20, 28, 44];
  let paper: Rgb = [255, 255, 255];
  let night = false;
  let field: HTMLCanvasElement | null = null;
  let grid = { ox: 0, oy: 0, cols: 0, rows: 0 };
  let versions: HTMLCanvasElement[] = [];
  let image: HTMLImageElement | null = null;
  let src: string | null = null;
  let ready = false;
  let broken = false;
  let tainted = false;
  let token = 0;
  let passes = 5;
  let shown = 0;
  let barShown = 0;
  let leaving: { from: number; start: number; dur: number } | null = null;
  const step = { idx: 0, from: 0, start: Number.NEGATIVE_INFINITY };
  const bloom = { on: false, x: 0, y: 0, cx: 0, cy: 0, amt: 0 };
  let raf = 0;
  let last = 0;
  let onScreen = true;

  const sheet = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  };

  const readColors = () => {
    const f = toRgba("var(--foreground)", canvas);
    const p = toRgba("var(--card)", canvas);
    ink = [f[0] * 255, f[1] * 255, f[2] * 255];
    paper = [p[0] * 255, p[1] * 255, p[2] * 255];
    night = luma(ink) > luma(paper);
  };

  const buildField = () => {
    if (!W || !H) return;
    const c = sheet();
    const g = c.getContext("2d");
    if (!g) return;
    g.fillStyle = css(paper);
    g.fillRect(0, 0, W, H);
    const cols = Math.max(1, Math.floor(w / PITCH));
    const rows = Math.max(1, Math.floor(h / PITCH));
    grid = { cols, rows, ox: (w - (cols - 1) * PITCH) / 2, oy: (h - (rows - 1) * PITCH) / 2 };
    const s = Math.max(1, Math.round(dpr));
    g.fillStyle = css(mix(paper, ink, 0.12));
    for (let r = 0; r < rows; r++) {
      const y = Math.round((grid.oy + r * PITCH) * dpr - s / 2);
      for (let k = 0; k < cols; k++) g.fillRect(Math.round((grid.ox + k * PITCH) * dpr - s / 2), y, s, s);
    }
    field = c;
  };

  const cells = (
    kind: Kind,
    size: number,
    data: Uint8ClampedArray,
    pw: number,
    ph: number,
    lo: number,
    span: number,
  ) => {
    const c = sheet();
    const g = c.getContext("2d");
    if (!g) return c;
    const cols = Math.ceil(w / size);
    const rows = Math.ceil(h / size);
    const ox = (w - cols * size) / 2;
    const oy = (h - rows * size) / 2;
    const sum = new Float32Array(cols * rows * 4);
    const colOf = new Int32Array(pw);
    for (let x = 0; x < pw; x++) colOf[x] = clamp(Math.floor((x + 0.5 - ox) / size), 0, cols - 1);
    for (let y = 0; y < ph; y++) {
      const row = clamp(Math.floor((y + 0.5 - oy) / size), 0, rows - 1) * cols;
      for (let x = 0; x < pw; x++) {
        const k = (row + colOf[x]) * 4;
        const i = (y * pw + x) * 4;
        sum[k] += data[i];
        sum[k + 1] += data[i + 1];
        sum[k + 2] += data[i + 2];
        sum[k + 3] += 1;
      }
    }
    const coverage = (k: number) => {
      const n = sum[k + 3] || 1;
      const tone = clamp((luma([sum[k] / n, sum[k + 1] / n, sum[k + 2] / n]) - lo) / span);
      return night ? tone : 1 - tone;
    };

    if (kind === "dots") {
      g.fillStyle = css(paper);
      g.fillRect(0, 0, W, H);
      g.fillStyle = css(ink);
      g.beginPath();
      const rad = size * 0.46 * dpr;
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          if (coverage((r * cols + k) * 4) <= threshold(k, r)) continue;
          const cx = (ox + (k + 0.5) * size) * dpr;
          const cy = (oy + (r + 0.5) * size) * dpr;
          g.moveTo(cx + rad, cy);
          g.arc(cx, cy, rad, 0, TAU);
        }
      }
      g.fill();
      return c;
    }

    const out = g.createImageData(W, H);
    const px = new Uint32Array(out.data.buffer);
    const xs = new Int32Array(cols + 1);
    const ys = new Int32Array(rows + 1);
    for (let k = 0; k <= cols; k++) xs[k] = clamp(Math.round((ox + k * size) * dpr), 0, W);
    for (let r = 0; r <= rows; r++) ys[r] = clamp(Math.round((oy + r * size) * dpr), 0, H);
    const tones = [0, 1 / 3, 2 / 3, 1].map((t) => {
      const m = mix(paper, ink, t);
      return pack(Math.round(m[0]), Math.round(m[1]), Math.round(m[2]));
    });
    const quant = (v: number, t: number) => {
      const q = (v / 255) * (LEVELS - 1);
      const base = Math.floor(q);
      return Math.round((Math.min(LEVELS - 1, base + (q - base > t ? 1 : 0)) / (LEVELS - 1)) * 255);
    };
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const i = (r * cols + k) * 4;
        const t = threshold(k, r);
        let colour: number;
        if (kind === "tones") {
          const q = coverage(i) * 3;
          const base = Math.floor(q);
          colour = tones[Math.min(3, base + (q - base > t ? 1 : 0))];
        } else {
          const n = sum[i + 3] || 1;
          colour = pack(quant(sum[i] / n, t), quant(sum[i + 1] / n, t), quant(sum[i + 2] / n, t));
        }
        for (let y = ys[r]; y < ys[r + 1]; y++) px.fill(colour, y * W + xs[k], y * W + xs[k + 1]);
      }
    }
    g.putImageData(out, 0, 0);
    return c;
  };

  const picture = () => {
    const c = sheet();
    const g = c.getContext("2d");
    if (!g || !image) return c;
    g.fillStyle = css(paper);
    g.fillRect(0, 0, W, H);
    g.imageSmoothingQuality = "high";
    const [sx, sy, sw, sh] = cover(image.naturalWidth || 1, image.naturalHeight || 1, W, H);
    g.drawImage(image, sx, sy, sw, sh, 0, 0, W, H);
    return c;
  };

  const buildVersions = () => {
    if (!field) return;
    const base = field;
    const recipes = ladder(passes);
    if (!image || broken) {
      versions = [base, ...recipes.map(() => base)];
      return;
    }
    const pw = Math.max(1, Math.round(w));
    const ph = Math.max(1, Math.round(h));
    let data: Uint8ClampedArray | null = null;
    if (!tainted) {
      const probe = document.createElement("canvas");
      probe.width = pw;
      probe.height = ph;
      const pg = probe.getContext("2d", { willReadFrequently: true });
      if (pg) {
        pg.imageSmoothingQuality = "high";
        const [sx, sy, sw, sh] = cover(image.naturalWidth || 1, image.naturalHeight || 1, pw, ph);
        pg.drawImage(image, sx, sy, sw, sh, 0, 0, pw, ph);
        try {
          data = pg.getImageData(0, 0, pw, ph).data;
        } catch {
          tainted = true;
        }
      }
    }
    if (!data) {
      versions = [base, ...recipes.map((r) => (r.kind === "picture" ? picture() : base))];
      return;
    }
    const hist = new Uint32Array(256);
    for (let i = 0; i < data.length; i += 4) {
      hist[Math.min(255, Math.round(luma([data[i], data[i + 1], data[i + 2]])))]++;
    }
    const cut = pw * ph * 0.02;
    let lo = 0;
    let hi = 255;
    for (let v = 0, acc = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= cut) {
        lo = v;
        break;
      }
    }
    for (let v = 255, acc = 0; v >= 0; v--) {
      acc += hist[v];
      if (acc >= cut) {
        hi = v;
        break;
      }
    }
    const span = Math.max(32, hi - lo);
    const pixels = data;
    versions = [
      base,
      ...recipes.map((r) => (r.kind === "picture" ? picture() : cells(r.kind, r.cell, pixels, pw, ph, lo, span))),
    ];
  };

  const indexOf = (p: number) => {
    const n = versions.length - 1;
    return p >= 1 ? n : Math.min(n, Math.floor(p * n + 1e-6));
  };

  const drawBloom = (top: number) => {
    if (!ctx || bloom.amt < 0.01) return;
    const { ox, oy, cols, rows } = grid;
    const c0 = Math.max(0, Math.floor((bloom.cx - REACH - ox) / PITCH));
    const c1 = Math.min(cols - 1, Math.ceil((bloom.cx + REACH - ox) / PITCH));
    const r0 = Math.max(0, Math.floor((bloom.cy - REACH - oy) / PITCH));
    const r1 = Math.min(rows - 1, Math.ceil((bloom.cy + REACH - oy) / PITCH));
    if (c0 > c1 || r0 > r1) return;
    const x0 = Math.max(0, Math.floor((ox + (c0 - 0.5) * PITCH) * dpr));
    const x1 = Math.min(W, Math.ceil((ox + (c1 + 0.5) * PITCH) * dpr));
    const y0 = Math.max(top, Math.floor((oy + (r0 - 0.5) * PITCH) * dpr));
    const y1 = Math.min(H, Math.ceil((oy + (r1 + 0.5) * PITCH) * dpr));
    if (y1 <= y0 || x1 <= x0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    ctx.fillStyle = css(paper);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    const s = Math.max(1, Math.round(dpr));
    const rest = css(mix(paper, ink, 0.12));
    for (let r = r0; r <= r1; r++) {
      const y = oy + r * PITCH;
      for (let k = c0; k <= c1; k++) {
        const x = ox + k * PITCH;
        let t = 1 - Math.hypot(x - bloom.cx, y - bloom.cy) / REACH;
        t = t > 0 ? t * t * (3 - 2 * t) * bloom.amt : 0;
        if (t < 0.04) {
          ctx.fillStyle = rest;
          ctx.fillRect(Math.round(x * dpr - s / 2), Math.round(y * dpr - s / 2), s, s);
          continue;
        }
        ctx.fillStyle = css(mix(paper, ink, 0.12 + 0.14 * t));
        ctx.beginPath();
        ctx.arc(x * dpr, y * dpr, (0.6 + 2.4 * t) * dpr, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  const draw = (now: number) => {
    if (!ctx || !field) return false;
    const n = versions.length - 1;
    if ((!src && !leaving) || !ready || n < 1) {
      ctx.drawImage(field, 0, 0);
      drawBloom(0);
      return false;
    }
    if (live.reduce) {
      const idx = leaving ? 0 : indexOf(shown);
      if (idx !== step.idx) {
        step.from = step.idx;
        step.idx = idx;
        step.start = now;
      }
      const a = clamp((now - step.start) / (leaving ? 200 : 160));
      ctx.drawImage(versions[Math.min(n, step.from)], 0, 0);
      if (a > 0) {
        ctx.globalAlpha = a;
        ctx.drawImage(versions[Math.min(n, step.idx)], 0, 0);
        ctx.globalAlpha = 1;
      }
      return a < 1;
    }
    if (shown >= 1) {
      ctx.drawImage(versions[n], 0, 0);
      return false;
    }
    const seg = shown * n;
    const k = Math.min(n, Math.floor(seg) + 1);
    const y = Math.round((seg - (k - 1)) * H);
    if (y > 0) ctx.drawImage(versions[k], 0, 0, W, y, 0, 0, W, y);
    if (y < H) ctx.drawImage(versions[k - 1], 0, y, W, H - y, 0, y, W, H - y);
    if (k === 1) drawBloom(y);
    if (y > 0 && y < H) {
      const t = Math.max(1, Math.round(dpr));
      ctx.fillStyle = css(ink, 0.2);
      ctx.fillRect(0, clamp(y - Math.floor(t / 2), 0, H - t), W, t);
    }
    return false;
  };

  const tick = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 1 / 60;
    last = now;
    let busy = false;
    if (leaving) {
      const t = clamp((now - leaving.start) / leaving.dur);
      shown = leaving.from * (1 - t * t * (3 - 2 * t));
      if (t >= 1) {
        leaving = null;
        image = null;
        ready = false;
        versions = [];
        shown = 0;
        hooks.left();
      } else busy = true;
    } else if (src && ready && live.status !== "error" && live.goal > shown) {
      if (live.reduce) shown = live.goal;
      else {
        shown += (live.goal - shown) * (1 - Math.exp(-dt * (live.status === "done" ? 8 : 4.5)));
        if (live.goal - shown < 0.0004) shown = live.goal;
        else busy = true;
      }
    }
    const el = bar.current;
    if (el) {
      const target = live.status === "done" ? 1 : live.goal;
      if (live.reduce || Math.abs(target - barShown) < 0.0004) barShown = target;
      else {
        barShown += (target - barShown) * (1 - Math.exp(-dt * 6));
        busy = true;
      }
      el.style.transform = `translateX(${((barShown - 1) * 100).toFixed(3)}%)`;
    }
    const want = bloom.on ? 1 : 0;
    if (live.reduce) {
      bloom.amt = want;
      bloom.cx = bloom.x;
      bloom.cy = bloom.y;
    } else {
      const f = 1 - Math.exp(-dt * 12);
      bloom.cx += (bloom.x - bloom.cx) * f;
      bloom.cy += (bloom.y - bloom.cy) * f;
      bloom.amt += (want - bloom.amt) * (1 - Math.exp(-dt * (bloom.on ? 9 : 6)));
      if (Math.abs(want - bloom.amt) < 0.005) bloom.amt = want;
      else busy = true;
      if (bloom.amt > 0 && Math.hypot(bloom.x - bloom.cx, bloom.y - bloom.cy) > 0.25) busy = true;
    }
    if (draw(now)) busy = true;
    if (busy) raf = requestAnimationFrame(tick);
    else last = 0;
  };

  const wake = () => {
    if (!raf && onScreen && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  const load = (next: string, start: number) => {
    src = next;
    image = null;
    ready = false;
    broken = false;
    tainted = false;
    versions = [];
    const mine = ++token;
    const im = new Image();
    im.decoding = "async";
    const finish = (ok: boolean) => {
      if (mine !== token) return;
      image = ok ? im : null;
      broken = !ok;
      ready = true;
      if (ok) hooks.natural(im.naturalWidth, im.naturalHeight);
      buildVersions();
      shown = Math.max(shown, start);
      step.idx = step.from = indexOf(shown);
      step.start = Number.NEGATIVE_INFINITY;
      wake();
    };
    im.onload = () => finish(true);
    im.onerror = () => finish(false);
    im.src = next;
  };

  const resize = () => {
    const nw = canvas.clientWidth;
    const nh = canvas.clientHeight;
    const nd = Math.min(2, window.devicePixelRatio || 1);
    if (nw === w && nh === h && nd === dpr) return;
    w = nw;
    h = nh;
    dpr = nd;
    W = Math.max(1, Math.round(w * dpr));
    H = Math.max(1, Math.round(h * dpr));
    canvas.width = W;
    canvas.height = H;
    buildField();
    if (ready) buildVersions();
    wake();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
    if (onScreen) wake();
  });
  io.observe(canvas);
  const onVisibility = () => {
    if (!document.hidden) wake();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const offTheme = onThemeChange(() => {
    readColors();
    buildField();
    if (ready) buildVersions();
    wake();
  }, canvas);
  readColors();
  resize();

  return {
    set(next) {
      live = next;
      if (next.passes !== passes) {
        passes = next.passes;
        if (ready) buildVersions();
      }
      if (next.src !== src) {
        if (next.src === null) {
          token++;
          src = null;
          if (ready && !broken && shown > 0) {
            leaving = { from: shown, start: clock(), dur: next.reduce ? 200 : Math.max(240, 500 * shown) };
          } else {
            leaving = null;
            image = null;
            ready = false;
            versions = [];
            shown = 0;
            hooks.left();
          }
        } else {
          leaving = null;
          shown = 0;
          barShown = fresh ? next.goal : 0;
          load(next.src, fresh ? (next.status === "done" ? 1 : next.goal) : 0);
        }
      }
      fresh = false;
      wake();
    },
    drag(on, x, y) {
      if (on && x !== undefined && y !== undefined) {
        if (bloom.amt < 0.01) {
          bloom.cx = x;
          bloom.cy = y;
        }
        bloom.x = x;
        bloom.y = y;
      }
      bloom.on = on;
      wake();
    },
    destroy() {
      token++;
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      offTheme();
    },
  };
}

const trimStart = "[text-box:trim-start_cap_alphabetic]";
const trimEnd = "[text-box:trim-end_cap_alphabetic]";
const halo = "[text-shadow:0_0_3px_var(--card),0_0_8px_var(--card),0_0_14px_var(--card)]";

const textButton = cn(
  "-mx-1 cursor-pointer rounded-sm px-1 font-medium text-foreground underline decoration-foreground/30 decoration-1 underline-offset-[3px] outline-none",
  "transition-[text-decoration-color] duration-150 ease-settle data-[hovered]:decoration-foreground",
  "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
);

function Bar({ progress, error, barRef }: { progress: number; error: boolean; barRef: RefObject<HTMLElement | null> }) {
  const [start] = useState(progress);
  return (
    <div className="relative h-1 overflow-hidden rounded-full bg-muted ring-1 ring-border ring-inset rtl:-scale-x-100">
      <div
        ref={(el) => {
          barRef.current = el;
          return () => {
            if (barRef.current === el) barRef.current = null;
          };
        }}
        className={cn(
          "absolute inset-0 flex transition-colors duration-200 ease-settle",
          error ? "text-destructive" : "text-brand",
        )}
        style={{ transform: `translateX(${((start - 1) * 100).toFixed(3)}%)` }}
      >
        <span className="h-full flex-1 bg-current" />
        <svg
          viewBox="0 0 24 4"
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className="h-full w-6 shrink-0"
        >
          <path d={TAIL} fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

interface MetaProps {
  value: PhotoUploadValue;
  status: PhotoUploadStatus;
  progress: number;
  rate: number | null;
  natural: [number, number] | null;
  labels: Required<PhotoUploadLabels>;
  reduce: boolean;
  barRef: RefObject<HTMLElement | null>;
  onRemove?: () => void;
  onRetry?: () => void;
}

function Meta({ value, status, progress, rate, natural, labels, reduce, barRef, onRemove, onRetry }: MetaProps) {
  const ended = status === "done" || status === "error";
  const p = clamp(progress);
  const [sent, total] = sentOf(p * value.size, value.size);
  const width = value.width ?? natural?.[0];
  const height = value.height ?? natural?.[1];
  const left = rate && rate > 0 ? ((1 - p) * value.size) / rate : null;
  const kind = status === "done" ? "done" : status === "error" ? "error" : "progress";
  const line = {
    initial: { opacity: 0, y: reduce ? 0 : 4 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, transition: { duration: 0.12 } },
    transition: reduce ? { duration: 0.15 } : SETTLE,
  };

  return (
    <div className="px-1.5 pt-3.5 pb-1.5">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "min-w-0 flex-1 overflow-x-clip text-ellipsis whitespace-nowrap font-mono text-[13px] leading-5 text-foreground",
            trimStart,
          )}
        >
          {value.name}
        </span>
        {ended ? (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="-my-2 -me-1.5 flex shrink-0"
          >
            <CloseButton aria-label={labels.remove} onPress={onRemove} />
          </motion.span>
        ) : rate ? (
          <span className={cn("shrink-0 text-[13px] leading-5 text-muted-foreground tabular-nums", trimStart)}>
            {rateOf(rate)}
            {left !== null ? ` · ${labels.left(timeOf(left))}` : ""}
          </span>
        ) : null}
      </div>
      <div className="mt-1.5 text-[13px] leading-5">
        <AnimatePresence mode="wait" initial={false}>
          {kind === "progress" && (
            <motion.p key="progress" {...line} className={cn("text-muted-foreground tabular-nums", trimEnd)}>
              {labels.sent(sent, total)}
            </motion.p>
          )}
          {kind === "done" && (
            <motion.p key="done" {...line} className="flex min-w-0 items-center gap-1.5 text-success-strong">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5 shrink-0">
                <motion.path
                  d="M3.25 8.5 6.5 11.75 12.75 4.75"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: reduce ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
                />
              </svg>
              <span className={cn("min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap tabular-nums", trimEnd)}>
                {[labels.uploaded, bytes(value.size), width && height ? `${width} × ${height}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </motion.p>
          )}
          {kind === "error" && (
            <motion.p key="error" {...line} className="flex items-center gap-1.5">
              <span className={cn("text-destructive", trimEnd)}>{labels.failed}</span>
              <span aria-hidden="true" className={cn("text-muted-foreground", trimEnd)}>
                ·
              </span>
              <AriaButton onPress={onRetry} className={textButton}>
                {labels.retry}
              </AriaButton>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {status !== "done" && (
          <motion.div
            key="bar"
            exit={{
              opacity: 0,
              height: 0,
              marginTop: 0,
              transition: { duration: reduce ? 0.12 : 0.24, delay: reduce ? 0 : 0.28, ease: [0.4, 0, 0.2, 1] },
            }}
            className="mt-3"
          >
            <AriaProgressBar
              value={Math.round(p * 100)}
              aria-label={labels.progress(value.name)}
              valueLabel={labels.sent(sent, total)}
            >
              <Bar progress={p} error={status === "error"} barRef={barRef} />
            </AriaProgressBar>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PhotoUpload({
  value = null,
  progress = 0,
  status = "idle",
  speed,
  onSelect,
  onRemove,
  onRetry,
  accept = "image/*",
  maxSize,
  formats = "JPG, PNG or HEIC",
  passes = 5,
  alt,
  labels: own,
  className,
  ...props
}: PhotoUploadProps) {
  const labels = { ...LABELS, ...own };
  const reduce = useReducedMotion() ?? false;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLElement | null>(null);
  const engine = useRef<Engine | null>(null);
  const meter = useRef<{ id: unknown; t: number; bytes: number; rate: number | null; at: number } | null>(null);
  const rules = accept
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);

  const file = value?.src ? undefined : value?.file;
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setFileUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = value ? (value.src ?? fileUrl) : null;

  const identity: unknown = value ? (value.src ?? value.file ?? value.name) : null;
  const [seen, setSeen] = useState(identity);
  const [leaving, setLeaving] = useState(false);
  const [natural, setNatural] = useState<[number, number] | null>(null);
  const [round, setRound] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  if (identity !== seen) {
    setSeen(identity);
    setNatural(null);
    if (identity === null) setLeaving(true);
    else {
      setLeaving(false);
      setRound((n) => n + 1);
    }
  }
  const filled = value !== null || leaving;
  const goal = status === "done" ? 1 : clamp(progress);
  const size = value?.size ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const e = createEngine(canvas, barRef, {
      left: () => setLeaving(false),
      natural: (w, h) => setNatural([w, h]),
    });
    engine.current = e;
    return () => {
      e.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.set({ src, goal, status, passes, reduce });
  });

  useEffect(() => {
    if (status !== "uploading" || identity === null) {
      meter.current = null;
      setRate(null);
      return;
    }
    const t = clock();
    const sent = clamp(progress) * size;
    const m = meter.current;
    if (!m || m.id !== identity) {
      meter.current = { id: identity, t, bytes: sent, rate: null, at: 0 };
      setRate(null);
      return;
    }
    const dt = (t - m.t) / 1000;
    if (dt < 0.08) return;
    const now = Math.max(0, (sent - m.bytes) / dt);
    m.rate = m.rate === null ? now : m.rate * 0.65 + now * 0.35;
    m.t = t;
    m.bytes = sent;
    if (m.at === 0 || t - m.at > 500) {
      m.at = t;
      setRate(m.rate);
    }
  }, [progress, status, identity, size]);

  const take = (files: File[]) => {
    const next = files[0];
    if (!next) return;
    if (!accepts(next, rules)) {
      setNotice(labels.notAccepted);
      return;
    }
    if (maxSize != null && next.size > maxSize) {
      setNotice(labels.tooLarge(bytes(maxSize, true)));
      return;
    }
    setNotice(null);
    onSelect?.(next);
  };

  const onDrop: DropZoneProps["onDrop"] = async (event) => {
    engine.current?.drag(false);
    const item = event.items.find(isFileDropItem);
    if (item) take([await item.getFile()]);
  };

  const shownRate = speed ?? rate;
  const announce =
    notice ??
    (value
      ? status === "uploading"
        ? labels.progress(value.name)
        : status === "done"
          ? `${labels.uploaded}, ${value.name}`
          : status === "error"
            ? `${labels.failed}, ${value.name}`
            : ""
      : "");

  return (
    <div
      {...props}
      className={cn("w-full rounded-2xl border border-border bg-card p-2 text-foreground shadow-sm", className)}
    >
      <DropZone
        aria-label={labels.title}
        isDisabled={filled}
        getDropOperation={() => (filled ? "cancel" : "copy")}
        onDropEnter={(event) => {
          setNotice(null);
          engine.current?.drag(true, event.x, event.y);
        }}
        onDropMove={(event) => engine.current?.drag(true, event.x, event.y)}
        onDropExit={() => engine.current?.drag(false)}
        onDrop={onDrop}
        className={({ isDropTarget, isFocusVisible }) =>
          cn(
            "relative isolate block aspect-[16/10] w-full overflow-hidden rounded-xl border outline-none",
            "transition-[border-color,box-shadow] duration-200 ease-settle",
            filled
              ? "border-solid border-foreground/10"
              : isDropTarget
                ? "border-dashed border-foreground"
                : "border-dashed border-border-strong",
            isFocusVisible && "ring-[3px] ring-ring",
          )
        }
      >
        {({ isDropTarget }) => (
          <>
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 block size-full"
            />
            {value ? <div role="img" aria-label={alt ?? value.name} className="absolute inset-0" /> : null}
            <div
              inert={filled}
              className={cn(
                "absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-opacity ease-settle",
                filled ? "pointer-events-none opacity-0 duration-[120ms]" : "opacity-100 duration-200",
              )}
            >
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-lg border border-border bg-card text-foreground shadow-xs"
              >
                <ImageUp className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className={cn("mt-3 text-sm leading-5 font-medium text-foreground", halo)}>
                {isDropTarget ? labels.dropping : labels.title}
              </span>
              <p
                className={cn(
                  "mt-1 text-[13px] leading-5 text-balance text-muted-foreground",
                  halo,
                  !notice && trimEnd,
                )}
              >
                {labels.or}{" "}
                <FileTrigger acceptedFileTypes={rules} onSelect={(list) => take(list ? Array.from(list) : [])}>
                  <AriaButton className={textButton}>{labels.browse}</AriaButton>
                </FileTrigger>
                {" · "}
                <span className="whitespace-nowrap">
                  {formats}
                  {maxSize != null ? "," : ""}
                </span>
                {maxSize != null ? (
                  <>
                    {" "}
                    <span className="whitespace-nowrap">{labels.limit(bytes(maxSize, true))}</span>
                  </>
                ) : null}
              </p>
              {notice ? <p className={cn("mt-2 text-[13px] leading-5 text-destructive", trimEnd)}>{notice}</p> : null}
            </div>
          </>
        )}
      </DropZone>
      <AnimatePresence initial={false}>
        {value ? (
          <motion.div
            key={round}
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.12 } }
                : { opacity: 0, height: 0, transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] } }
            }
            transition={reduce ? { duration: 0.15 } : SETTLE}
            className="overflow-hidden"
          >
            <Meta
              value={value}
              status={status}
              progress={progress}
              rate={status === "uploading" ? shownRate : null}
              natural={natural}
              labels={labels}
              reduce={reduce}
              barRef={barRef}
              onRemove={onRemove}
              onRetry={onRetry}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

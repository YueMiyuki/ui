#!/usr/bin/env node

import fs from "node:fs";
import { BASE_URL, checkServer, launchBrowser, watchPage } from "./lib/browser.mjs";
import { readItems } from "./lib/items.mjs";

const HELP = `Usage: node scripts/ink.mjs <slug>[:<demo>] [...more] [options]
       node scripts/ink.mjs --all [options]

Measures every padded surface in a demo to the ink of its text and lists what breaks
"Pad the ink, not the line box" (llm-docs/design-language.md):

  edge     a surface with 12px of padding or more whose first or last line of text is
           not trimmed with text-box, so the padding you see is larger than the padding set
  clipped  a trimmed box that also clips (truncate, line-clamp, overflow-hidden), which
           cuts descenders off
  icon     a control with an icon at one end and text at the other whose icon end does
           not have about 2px less inline padding than its text end

Options
  --all              every item; with --demos every demo of each, otherwise the first
  --demos            with a bare slug or --all, check every demo, not only the first
  --click <css>      click this before measuring (repeatable); an item's own
                     preview.thumbClick is clicked first, as for thumbnails
  --size 1200x800    viewport size
  --wait 1200        milliseconds to wait after the network is idle
  --min 12           smallest padding that counts as a surface
  --tolerance 1.5    pixels of air allowed before an edge is listed
  --jobs 4           pages at a time
  --json <file>      also write every finding to a file
  --quiet            only the summary line for each demo
  --help             show this text

Exit code 1 when anything is listed. Runs in system Chrome; MIYUKI_BROWSER works as elsewhere.`;

function fail(message) {
  console.error(`ink: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = {
    targets: [],
    clicks: [],
    all: false,
    demos: false,
    size: "1200x800",
    wait: 1200,
    min: 12,
    tolerance: 1.5,
    jobs: 4,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) fail(`${arg} needs a value. See --help.`);
      return v;
    };
    switch (arg) {
      case "--help":
      case "-h":
        console.log(HELP);
        process.exit(0);
        break;
      case "--all":
        opts.all = true;
        break;
      case "--demos":
        opts.demos = true;
        break;
      case "--quiet":
        opts.quiet = true;
        break;
      case "--click":
        opts.clicks.push(value());
        break;
      case "--size":
        opts.size = value();
        break;
      case "--wait":
        opts.wait = Number(value());
        break;
      case "--min":
        opts.min = Number(value());
        break;
      case "--tolerance":
        opts.tolerance = Number(value());
        break;
      case "--jobs":
        opts.jobs = Math.max(1, Number(value()) || 1);
        break;
      case "--json":
        opts.json = value();
        break;
      default:
        if (arg.startsWith("--")) fail(`Unknown option ${arg}. See --help.`);
        opts.targets.push(arg);
    }
  }
  const size = opts.size.match(/^(\d+)x(\d+)$/);
  if (!size) fail("--size must look like 1200x800");
  opts.viewport = { width: Number(size[1]), height: Number(size[2]) };
  if (!opts.all && opts.targets.length === 0) fail("Name at least one slug, or pass --all. See --help.");
  return opts;
}

function audit({ min, tolerance }) {
  const out = { surfaces: 0, edges: [], clipped: [], icons: [] };
  const ctx = document.createElement("canvas").getContext("2d");
  const fonts = new Map();
  const px = (v) => Number.parseFloat(v) || 0;
  const r1 = (n) => Math.round(n * 10) / 10;

  function alpha(color) {
    if (!color || color === "transparent") return 0;
    const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)\s*$/);
    if (slash) return Number.parseFloat(slash[1]) * (slash[2] ? 0.01 : 1);
    const legacy = color.match(/^rgba\(([^)]+)\)$/);
    if (legacy) {
      const parts = legacy[1].split(",");
      if (parts.length === 4) return Number.parseFloat(parts[3]);
    }
    return 1;
  }

  function shadowed(value) {
    if (!value || value === "none") return false;
    return value.split(/,(?![^(]*\))/).some((part) => {
      const lengths = part.match(/-?[\d.]+px/g) || [];
      if (!lengths.some((l) => Number.parseFloat(l) !== 0)) return false;
      const color = part
        .replace(/-?[\d.]+px/g, "")
        .replace("inset", "")
        .trim();
      return alpha(color) > 0.03;
    });
  }

  function bordered(cs, side) {
    return (
      px(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== "none" && alpha(cs[`border${side}Color`]) > 0.03
    );
  }

  function filled(cs) {
    return alpha(cs.backgroundColor) > 0.03 || cs.backgroundImage !== "none" || shadowed(cs.boxShadow);
  }

  function metrics(el) {
    const cs = getComputedStyle(el);
    const key = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    let m = fonts.get(key);
    if (!m) {
      ctx.font = key;
      const h = ctx.measureText("H");
      m = { asc: h.fontBoundingBoxAscent, desc: h.fontBoundingBoxDescent, cap: h.actualBoundingBoxAscent };
      fonts.set(key, m);
    }
    return m;
  }

  function describe(el) {
    const tag = el.tagName.toLowerCase();
    const slot = el.getAttribute("data-slot");
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 4).join(".") : "";
    return tag + (slot ? `[data-slot=${slot}]` : "") + (cls ? `.${cls}` : "");
  }

  const SOLID = new Set([
    "IMG",
    "SVG",
    "CANVAS",
    "VIDEO",
    "IFRAME",
    "INPUT",
    "TEXTAREA",
    "SELECT",
    "BUTTON",
    "HR",
    "PROGRESS",
    "METER",
    "PICTURE",
    "PRE",
  ]);
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "NEXTJS-PORTAL", "OPTION"]);

  function shown(el, cs) {
    if (cs.display === "none" || cs.visibility !== "visible" || px(cs.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  }

  function blockOf(node) {
    let el = node.parentElement;
    while (el) {
      const d = getComputedStyle(el).display;
      if (d !== "inline" && d !== "contents") return el;
      el = el.parentElement;
    }
    return null;
  }

  function collect(surface, side) {
    const lines = [];
    const solids = [];
    const walk = (el) => {
      for (const node of el.childNodes) {
        if (node.nodeType === 3) {
          if (!/\S/.test(node.nodeValue)) continue;
          const m = metrics(node.parentElement);
          if (!(m.asc + m.desc > 0)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            if (rect.width < 0.5 || rect.height < 0.5) continue;
            const s = rect.height / (m.asc + m.desc);
            const baseline = rect.top + m.asc * s;
            lines.push({ node, rect, s, m, baseline, capTop: baseline - m.cap * s });
          }
          continue;
        }
        if (node.nodeType !== 1) continue;
        const tag = node.tagName.toUpperCase();
        if (SKIP.has(tag)) continue;
        const cs = getComputedStyle(node);
        if (cs.position === "absolute" || cs.position === "fixed") continue;
        if (!shown(node, cs)) continue;
        const role = node.getAttribute("role");
        const solid =
          SOLID.has(tag) ||
          role === "button" ||
          role === "switch" ||
          role === "checkbox" ||
          role === "radio" ||
          role === "slider" ||
          filled(cs) ||
          bordered(cs, side);
        if (solid) {
          solids.push(node.getBoundingClientRect());
          continue;
        }
        walk(node);
      }
    };
    walk(surface);
    return { lines, solids };
  }

  function turned(el) {
    let node = el;
    for (let i = 0; i < 4 && node && node !== document.body; i++, node = node.parentElement) {
      const m = getComputedStyle(node).transform.match(/^matrix\(([^)]+)\)$/);
      if (!m) continue;
      const [, b, c] = m[1].split(",").map(Number);
      if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01) return true;
    }
    return false;
  }

  function edgeShows(el, cs, rect, side) {
    if (filled(cs) || bordered(cs, side)) return true;
    const top = side === "Top";
    const neighbour = top ? el.previousElementSibling : el.nextElementSibling;
    if (neighbour) {
      const ncs = getComputedStyle(neighbour);
      const nr = neighbour.getBoundingClientRect();
      const touching = top ? Math.abs(nr.bottom - rect.top) < 0.75 : Math.abs(nr.top - rect.bottom) < 0.75;
      if (touching && (neighbour.tagName === "HR" || bordered(ncs, top ? "Bottom" : "Top"))) return true;
    }
    let a = el.parentElement;
    for (let i = 0; i < 5 && a && a !== document.documentElement; i++, a = a.parentElement) {
      const acs = getComputedStyle(a);
      const ar = a.getBoundingClientRect();
      if (px(top ? acs.paddingTop : acs.paddingBottom) > 0.75) return false;
      const inner = top ? ar.top + px(acs.borderTopWidth) : ar.bottom - px(acs.borderBottomWidth);
      if (Math.abs(inner - (top ? rect.top : rect.bottom)) > 0.75) return false;
      if (filled(acs) || bordered(acs, side)) return true;
    }
    return false;
  }

  function check(el, cs, rect, side) {
    const top = side === "Top";
    const pad = px(top ? cs.paddingTop : cs.paddingBottom);
    if (pad < min) return;
    if (cs.writingMode.startsWith("vertical") || turned(el)) return;
    if (cs.display === "table-cell") return;
    if (!edgeShows(el, cs, rect, side)) return;
    if (cs.overflowY !== "visible" && el.scrollHeight > el.clientHeight + 1) {
      if (!top || el.scrollTop > 0) return;
    }
    const { lines, solids } = collect(el, side);
    if (lines.length === 0) return;
    out.surfaces++;
    let line = lines[0];
    for (const l of lines) {
      if (top ? l.capTop < line.capTop : l.baseline > line.baseline) line = l;
    }
    const inkAt = top ? line.capTop : line.baseline;
    for (const s of solids) {
      if (top ? s.top <= inkAt + 0.5 : s.bottom >= inkAt - 0.5) return;
    }
    const inner = top ? rect.top + px(cs.borderTopWidth) : rect.bottom - px(cs.borderBottomWidth);
    const ink = top ? inkAt - inner : inner - inkAt;
    const block = blockOf(line.node);
    if (!block) return;
    const bcs = getComputedStyle(block);
    const br = block.getBoundingClientRect();
    let state = "untrimmed";
    if (/flex|grid/.test(bcs.display) && line.node.parentElement === block) state = "bare text in a flex or grid box";
    else {
      const content = (line.m.asc + line.m.desc) * line.s;
      const lh = bcs.lineHeight === "normal" ? content : px(bcs.lineHeight);
      const untrimmed = -(lh - content) / 2;
      const trimmed = (top ? line.m.asc - line.m.cap : line.m.desc) * line.s;
      const overhang = top
        ? br.top + px(bcs.borderTopWidth) + px(bcs.paddingTop) - line.rect.top
        : line.rect.bottom - (br.bottom - px(bcs.borderBottomWidth) - px(bcs.paddingBottom));
      if (Math.abs(overhang - trimmed) < Math.abs(overhang - untrimmed)) state = "trimmed";
    }
    if (state === "trimmed") return;
    if (ink - pad <= tolerance || ink - pad > 40) return;
    out.edges.push({
      side: top ? "top" : "bottom",
      pad: r1(pad),
      ink: r1(ink),
      air: r1(ink - pad),
      state,
      surface: describe(el),
      holder: describe(block),
      text: line.node.nodeValue.trim().replace(/\s+/g, " ").slice(0, 32),
    });
  }

  function iconCheck(el, cs) {
    if (
      el.matches('button, a, [role="button"], [role="tab"], summary') &&
      /flex/.test(cs.display) &&
      !cs.flexDirection.startsWith("column")
    ) {
      const kids = [...el.childNodes].filter((n) => {
        if (n.nodeType === 3) return /\S/.test(n.nodeValue);
        if (n.nodeType !== 1) return false;
        const k = getComputedStyle(n);
        return k.position !== "absolute" && k.position !== "fixed" && shown(n, k);
      });
      const icon = (n) => {
        if (n?.nodeType !== 1) return false;
        const svg =
          n.tagName.toLowerCase() === "svg"
            ? n
            : n.children.length === 1 &&
                n.firstElementChild.tagName.toLowerCase() === "svg" &&
                !/\S/.test(n.textContent || "")
              ? n.firstElementChild
              : null;
        return Boolean(svg) && n.getBoundingClientRect().width <= 28;
      };
      if (kids.length > 1 && /\S/.test(el.textContent || "")) {
        const first = icon(kids[0]);
        const last = icon(kids[kids.length - 1]);
        const rtl = cs.direction === "rtl";
        const startPad = px(rtl ? cs.paddingRight : cs.paddingLeft);
        const endPad = px(rtl ? cs.paddingLeft : cs.paddingRight);
        const other = first ? kids[kids.length - 1] : kids[0];
        const plain =
          other.nodeType === 3 ||
          (/\S/.test(other.textContent || "") &&
            !other.matches("img, kbd, [role=img]") &&
            !other.querySelector("img, [role=img]") &&
            !filled(getComputedStyle(other)));
        const used = kids.reduce((w, n) => {
          if (n.nodeType !== 3) return w + n.getBoundingClientRect().width;
          const range = document.createRange();
          range.selectNodeContents(n);
          return w + range.getBoundingClientRect().width;
        }, 0);
        const row = !cs.justifyContent.includes("center") && el.clientWidth - startPad - endPad - used > 32;
        if (plain && !row && first !== last && Math.min(startPad, endPad) >= 6) {
          const iconPad = first ? startPad : endPad;
          const textPad = first ? endPad : startPad;
          const diff = textPad - iconPad;
          if (diff < 1.5 || diff > 4.5) {
            out.icons.push({
              element: describe(el),
              iconEnd: first ? "start" : "end",
              iconPad: r1(iconPad),
              textPad: r1(textPad),
              text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32),
            });
          }
        }
      }
    }
  }

  for (const el of document.body.querySelectorAll("*")) {
    const tag = el.tagName.toUpperCase();
    if (SKIP.has(tag) || el.closest("nextjs-portal, svg, [data-show-play], [data-pointer-show]")) continue;
    const cs = getComputedStyle(el);
    if (!shown(el, cs)) continue;
    const rect = el.getBoundingClientRect();
    iconCheck(el, cs);
    if (SOLID.has(tag)) continue;

    const trim = cs.textBoxTrim || cs.getPropertyValue("text-box-trim");
    if (trim && trim !== "none" && /\S/.test(el.textContent || "")) {
      const fs = px(cs.fontSize);
      const end = /end|both/.test(trim);
      const start = /start|both/.test(trim);
      const self = cs.overflowY !== "visible";
      const parent = el.parentElement;
      const pcs = parent ? getComputedStyle(parent) : null;
      const pr = parent ? parent.getBoundingClientRect() : null;
      const parentClips =
        pcs &&
        pcs.overflowY !== "visible" &&
        px(pcs.paddingBottom) < 0.2 * fs &&
        px(cs.paddingBottom) < 0.2 * fs &&
        Math.abs(pr.bottom - px(pcs.borderBottomWidth) - rect.bottom) < 0.75;
      if (
        (end && self && px(cs.paddingBottom) < 0.2 * fs) ||
        (start && self && px(cs.paddingTop) < 0.1 * fs) ||
        (end && parentClips)
      ) {
        out.clipped.push({
          element: describe(el),
          overflow: self ? cs.overflowY : `parent ${pcs.overflowY}`,
          text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32),
        });
      }
    }

    if (el.matches("[data-preview], body")) continue;
    check(el, cs, rect, "Top");
    check(el, cs, rect, "Bottom");
  }
  return out;
}

const opts = parseArgs(process.argv.slice(2));
const catalogue = readItems();
if (!catalogue) fail("The registry has not been built. Run pnpm registry.");
const bySlug = new Map(catalogue.map((item) => [item.slug, item]));

const jobs = [];
for (const target of opts.all ? catalogue.map((item) => item.slug) : opts.targets) {
  const [slug, demo] = target.split(":");
  const item = bySlug.get(slug);
  if (!item) {
    console.error(`✗ ${slug} is not in the registry. Run pnpm registry to see why.`);
    continue;
  }
  if (item.demos.length === 0) continue;
  if (demo) {
    if (!item.demos.some((d) => d.name === demo)) {
      console.error(`✗ ${slug} has no demo "${demo}". Its demos: ${item.demos.map((d) => d.name).join(", ")}.`);
      continue;
    }
    jobs.push({ item, demo });
  } else if (opts.demos) for (const d of item.demos) jobs.push({ item, demo: d.name });
  else jobs.push({ item, demo: item.demos[0].name });
}
if (jobs.length === 0) process.exit(1);

await checkServer();
const browser = await launchBrowser();
const results = [];
let cursor = 0;

async function run(job) {
  const context = await browser.newContext({ viewport: opts.viewport, colorScheme: "light", deviceScaleFactor: 1 });
  const page = await context.newPage();
  const seen = watchPage(page);
  const name = `${job.item.slug}:${job.demo}`;
  try {
    await page.goto(`${BASE_URL}/preview/${job.item.slug}/${job.demo}?theme=light`, {
      waitUntil: "load",
      timeout: 60_000,
    });
    await page.waitForSelector("[data-preview]", { timeout: 15_000 });
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(opts.wait);
    const first = job.demo === job.item.demos[0].name;
    const clicks = [].concat((first && job.item.preview?.thumbClick) || [], opts.clicks);
    for (const selector of clicks) {
      await page
        .click(selector, { timeout: 5_000 })
        .catch((e) => seen.errors.push(`click ${selector}: ${e.message.split("\n")[0]}`));
      await page.waitForTimeout(500);
    }
    if (clicks.length) await page.waitForTimeout(400);
    const found = await page.evaluate(audit, { min: opts.min, tolerance: opts.tolerance });
    return { name, ...found, errors: seen.errors };
  } catch (error) {
    return { name, surfaces: 0, edges: [], clipped: [], icons: [], errors: [error.message.split("\n")[0]] };
  } finally {
    await context.close();
  }
}

function print(result) {
  const count = result.edges.length + result.clipped.length + result.icons.length;
  const mark = result.errors.length ? "!" : count ? "✗" : "✓";
  console.log(
    `${mark} ${result.name}  ${result.surfaces} edges measured, ${result.edges.length} untrimmed, ${result.clipped.length} clipped, ${result.icons.length} icon padding`,
  );
  for (const e of result.errors) console.log(`    error: ${e}`);
  if (opts.quiet) return;
  for (const e of result.edges) {
    console.log(`    edge    ${e.side.padEnd(6)} pad ${e.pad}, ink ${e.ink} (+${e.air}, ${e.state})  "${e.text}"`);
    console.log(`            surface ${e.surface}`);
    console.log(`            line in ${e.holder}`);
  }
  for (const c of result.clipped) {
    console.log(`    clipped ${c.overflow}  "${c.text}"`);
    console.log(`            ${c.element}`);
  }
  for (const i of result.icons) {
    console.log(
      `    icon    ${i.iconEnd} end pad ${i.iconPad}, text end pad ${i.textPad}; the icon end wants 2px less  "${i.text}"`,
    );
    console.log(`            ${i.element}`);
  }
}

try {
  await Promise.all(
    Array.from({ length: Math.min(opts.jobs, jobs.length) }, async () => {
      while (cursor < jobs.length) {
        const result = await run(jobs[cursor++]);
        results.push(result);
        print(result);
      }
    }),
  );
} finally {
  await browser.close();
}

const totals = results.reduce(
  (t, r) => ({
    edges: t.edges + r.edges.length,
    clipped: t.clipped + r.clipped.length,
    icons: t.icons + r.icons.length,
  }),
  { edges: 0, clipped: 0, icons: 0 },
);
if (results.length > 1) {
  const dirty = results.filter((r) => r.edges.length + r.clipped.length + r.icons.length > 0).length;
  console.log(
    `\n${results.length} demos, ${dirty} with findings: ${totals.edges} untrimmed edges, ${totals.clipped} clipped, ${totals.icons} icon paddings`,
  );
}
if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(results, null, 1));
process.exit(totals.edges + totals.clipped + totals.icons > 0 ? 1 : 0);

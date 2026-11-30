"use client";

import { Plus } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { type CSSProperties, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button as AriaButton, type Key, RadioButton, RadioField, RadioGroup } from "react-aria-components";
import { Badge } from "@/components/miyuki-ui/badge";
import { Button } from "@/components/miyuki-ui/button";
import { Checkbox } from "@/components/miyuki-ui/checkbox";
import { CodeBlock } from "@/components/miyuki-ui/code-block";
import { ColorPickerPanel } from "@/components/miyuki-ui/color-picker";
import { onThemeChange } from "@/components/miyuki-ui/lib/color";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";
import { Popover, PopoverTrigger } from "@/components/miyuki-ui/popover";
import { ProgressBar } from "@/components/miyuki-ui/progress";
import { Slider } from "@/components/miyuki-ui/slider";
import { Switch } from "@/components/miyuki-ui/switch";
import { Tab, TabList, TabPanel, Tabs } from "@/components/miyuki-ui/tabs";
import { cn } from "@/lib/utils";
import { contrast, fromHex, inGamut, type Lch, lab, parse, toHex } from "./color-math";
import { SectionHeading, useCopy } from "./parts";

interface Tokens {
  brand: string;
  foreground: string;
  soft: string;
  strong: string;
  ring: string;
}

interface Scheme {
  light: Tokens;
  night: Tokens;
}

const ATTR = "data-miyuki-water";
const SETTLE = { type: "spring", stiffness: 420, damping: 34 } as const;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const digits = (n: number, places: number) => {
  const s = n.toFixed(places).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
};

const fit = (color: Lch): Lch => {
  const inside = inGamut(color);
  return { l: Math.round(inside.l * 1000) / 1000, c: Math.floor(inside.c * 1000) / 1000, h: inside.h };
};

const print = ({ l, c, h }: Lch, alpha?: number) =>
  `oklch(${digits(l, 3)} ${digits(c, 3)} ${digits(c ? h : 0, 1)}${alpha ? ` / ${alpha}` : ""})`;

const ratio = (x: Lch, y: Lch) => contrast(lab(x), lab(y));

function lightBrand(color: Lch) {
  const white = fit({ l: 0.99, c: Math.min(0.004, color.c / 4), h: color.h });
  const dark = fit({ l: 0.2, c: Math.min(0.03, color.c / 4), h: color.h });
  const start = clamp(color.l, 0.42, 0.68);
  for (let step = 0; step <= 40; step++) {
    for (const shift of step ? [-step, step] : [0]) {
      const brand = fit({ l: clamp(start + shift * 0.005, 0.42, 0.68), c: color.c, h: color.h });
      if (ratio(brand, white) >= 4.5) return { brand, foreground: white };
      if (ratio(brand, dark) >= 4.5) return { brand, foreground: dark };
    }
  }
  return { brand: fit({ ...color, l: start }), foreground: dark };
}

function schemeFor(color: Lch): Scheme {
  const { c, h } = color;
  const { brand, foreground } = lightBrand(color);
  const night = fit({ l: clamp(color.l + 0.19, 0.68, 0.8), c: 0.92 * c, h });
  return {
    light: {
      brand: print(brand),
      foreground: print(foreground),
      soft: print(fit({ l: 0.94, c: Math.min(0.26 * c, 0.045), h })),
      strong: print(fit({ l: clamp(brand.l - 0.09, 0.3, 0.5), c: 0.96 * c, h })),
      ring: print(brand, 0.4),
    },
    night: {
      brand: print(night),
      foreground: print(fit({ l: 0.18, c: Math.min(0.03, c / 4), h })),
      soft: print(fit({ l: 0.3, c: 0.46 * c, h })),
      strong: print(fit({ l: Math.min(night.l + 0.08, 0.88), c: 0.77 * c, h })),
      ring: print(night, 0.45),
    },
  };
}

const own: Scheme = {
  light: {
    brand: "oklch(0.55 0.13 240)",
    foreground: "oklch(0.99 0.004 236)",
    soft: "oklch(0.94 0.034 232)",
    strong: "oklch(0.46 0.125 244)",
    ring: "oklch(0.55 0.13 240 / 0.4)",
  },
  night: {
    brand: "oklch(0.74 0.12 230)",
    foreground: "oklch(0.18 0.03 248)",
    soft: "oklch(0.3 0.06 240)",
    strong: "oklch(0.82 0.1 226)",
    ring: "oklch(0.74 0.12 230 / 0.45)",
  },
};

const presets = [
  { id: "water", name: "Water", color: { l: 0.55, c: 0.13, h: 240 } },
  { id: "seafoam", name: "Seafoam", color: { l: 0.53, c: 0.1, h: 178 } },
  { id: "wisteria", name: "Wisteria", color: { l: 0.55, c: 0.14, h: 295 } },
  { id: "plum", name: "Plum", color: { l: 0.55, c: 0.14, h: 350 } },
  { id: "moss", name: "Moss", color: { l: 0.53, c: 0.11, h: 135 } },
  { id: "persimmon", name: "Persimmon", color: { l: 0.55, c: 0.14, h: 52 } },
].map((p) => ({ ...p, hex: toHex(inGamut(p.color)), scheme: p.id === "water" ? own : schemeFor(p.color) }));

type Choice = { kind: "preset"; id: string } | { kind: "custom"; hex: string };

const WATER: Choice = { kind: "preset", id: "water" };

function resolveChoice(choice: Choice) {
  if (choice.kind === "custom") return { name: "Custom", hex: choice.hex, scheme: schemeFor(fromHex(choice.hex)) };
  const preset = presets.find((p) => p.id === choice.id) ?? presets[0];
  return { name: preset.name, hex: preset.hex, scheme: preset.scheme };
}

const block = (t: Tokens) =>
  [
    `  --brand: ${t.brand};`,
    `  --brand-foreground: ${t.foreground};`,
    `  --brand-soft: ${t.soft};`,
    `  --brand-strong: ${t.strong};`,
    `  --ring: ${t.ring};`,
  ].join("\n");

const stylesheet = (s: Scheme) => `:root,\n.light {\n${block(s.light)}\n}\n\n.dark {\n${block(s.night)}\n}\n`;

function write(hex: string | null, css: string) {
  const old = document.head.querySelector(`style[${ATTR}]`);
  if (hex == null) {
    old?.remove();
    return;
  }
  const el = old ?? document.createElement("style");
  el.setAttribute(ATTR, hex);
  if (el.textContent !== css) el.textContent = css;
  if (el !== document.head.lastElementChild) document.head.append(el);
}

function read(): Choice | null {
  const hex = document.head.querySelector(`style[${ATTR}]`)?.getAttribute(ATTR);
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const preset = presets.find((p) => p.hex === hex.toUpperCase());
  return preset ? { kind: "preset", id: preset.id } : { kind: "custom", hex: hex.toUpperCase() };
}

const swatchFill = (s: Scheme) =>
  ({ "--miyuki-color-day": s.light.brand, "--miyuki-color-night": s.night.brand }) as CSSProperties;

const fillClass = "bg-[var(--miyuki-color-day)] dark:bg-[var(--miyuki-color-night)]";

function Ring({ live }: { live: boolean }) {
  const reduce = useReducedMotion();
  const className = "pointer-events-none absolute -inset-1 rounded-full border-2 border-foreground @md:-inset-[5px]";
  if (!live) return <span aria-hidden="true" className={className} />;
  return (
    <motion.span
      layoutId="ring"
      aria-hidden="true"
      className={className}
      style={{ borderRadius: 999 }}
      transition={reduce ? { duration: 0 } : SETTLE}
    />
  );
}

const circle = cn(
  "group relative grid size-9 shrink-0 cursor-default place-items-center rounded-full outline-none select-none",
  "transition-[scale,box-shadow] duration-150 ease-settle data-[pressed]:scale-[0.94]",
  "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring data-[focus-visible]:ring-offset-4 data-[focus-visible]:ring-offset-background @md:data-[focus-visible]:ring-offset-[5px]",
);

function useContrast(ref: RefObject<HTMLElement | null>, version: unknown) {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const style = getComputedStyle(el);
        const fill = style.getPropertyValue("--brand").trim();
        const text = style.getPropertyValue("--brand-foreground").trim();
        if (!fill || !text) return;
        setValue(Math.floor(contrast(parse(fill, el), parse(text, el)) * 10) / 10);
      });
    };
    measure();
    const stop = onThemeChange(measure);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, [ref, version]);
  return value;
}

const legs = [
  {
    id: "out",
    label: "Outbound",
    route: "Otaru to Sapporo",
    train: "Rapid Airport 3, Tuesday 4 February",
    car: "Car 4",
    time: "08:40",
    taken: 72,
  },
  {
    id: "back",
    label: "Return",
    route: "Sapporo to Otaru",
    train: "Rapid Airport 154, Friday 7 February",
    car: "Car 2",
    time: "17:15",
    taken: 41,
  },
];

function Booking() {
  const [leg, setLeg] = useState<Key>("out");
  const current = legs.find((l) => l.id === leg) ?? legs[0];
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card px-5 pt-1.5 pb-5 shadow-sm">
      <Tabs selectedKey={leg} onSelectionChange={setLeg} className="gap-0">
        <TabList aria-label="Journey">
          {legs.map((l) => (
            <Tab key={l.id} id={l.id}>
              {l.label}
            </Tab>
          ))}
        </TabList>
        {legs.map((l) => (
          <TabPanel key={l.id} id={l.id} className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[15px] leading-5 font-medium text-foreground">{l.route}</h3>
                <p className="mt-1 text-[13px] leading-5 text-muted-foreground">{l.train}</p>
              </div>
              <Badge tone="brand">{l.car}</Badge>
            </div>
          </TabPanel>
        ))}
      </Tabs>
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 @md:grid-cols-2">
        <Checkbox defaultSelected>Window seat</Checkbox>
        <Switch defaultSelected>Snow alerts</Switch>
        <Slider
          label="Reminder"
          defaultValue={30}
          maxValue={50}
          step={5}
          formatOptions={{ style: "unit", unit: "minute" }}
        />
        <ProgressBar label="Seats taken" value={current.taken} />
      </div>
      <Button variant="brand" className="mt-6 w-full">
        Book the {current.time}
      </Button>
    </div>
  );
}

export function ChangeTheWater({ id, onApply }: { id: string; onApply?: () => void }) {
  const root = useRef<HTMLElement>(null);
  const group = useId();
  const [choice, setChoice] = useState<Choice>(WATER);
  const [custom, setCustom] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const { copied, copy, live } = useCopy();
  const frame = useRef(0);
  const notify = useRef<ReturnType<typeof setTimeout>>(undefined);
  const applyRef = useRef(onApply);

  useLayoutEffect(() => {
    applyRef.current = onApply;
  });

  useLayoutEffect(() => {
    const saved = read();
    if (saved) {
      setChoice(saved);
      if (saved.kind === "custom") setCustom(saved.hex);
    }
    setReady(true);
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(notify.current);
    },
    [],
  );

  const current = resolveChoice(choice);
  const css = stylesheet(current.scheme);
  const isWater = choice.kind === "preset" && choice.id === "water";
  const ratio = useContrast(root, version);
  const [said, setSaid] = useState("");

  useEffect(() => {
    if (version > 0 && ratio != null) setSaid(`${ratio.toFixed(1)} to 1 against its text`);
  }, [ratio, version]);

  const apply = (next: Choice) => {
    setChoice(next);
    const { hex, scheme } = resolveChoice(next);
    const text = stylesheet(scheme);
    const water = next.kind === "preset" && next.id === "water";
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      write(water ? null : hex, text);
      setVersion((n) => n + 1);
      clearTimeout(notify.current);
      notify.current = setTimeout(() => applyRef.current?.(), 120);
    });
  };

  const customScheme = custom ? schemeFor(fromHex(custom)) : null;
  const seed = custom ?? current.hex;

  return (
    <section ref={root} aria-labelledby={id} className="mt-20">
      <div className="grid grid-cols-1 gap-10 @3xl:grid-cols-2 @3xl:gap-12">
        <div className="min-w-0">
          <SectionHeading id={id} title="Change the water">
            Every on-state in the library reads one colour: checked boxes, switches, slider fills, the current tab,
            focus rings, brand buttons. Pick another and this page takes it, along with every demo on the site, until
            you reload. Charts and the three status colours stay as they are, and so does the Dark theme, which is
            neutral on purpose.
          </SectionHeading>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <LayoutGroup id={group}>
              <div className="flex flex-wrap items-center gap-2 @md:gap-3">
                <RadioGroup
                  aria-labelledby={id}
                  orientation="horizontal"
                  value={choice.kind === "preset" ? choice.id : null}
                  onChange={(value) => apply({ kind: "preset", id: value })}
                  className="flex flex-wrap items-center gap-2 @md:gap-3"
                >
                  {presets.map((p) => (
                    <RadioField key={p.id} value={p.id} aria-label={p.name}>
                      <RadioButton className={circle}>
                        {({ isSelected }) => (
                          <>
                            {isSelected && <Ring live={ready} />}
                            <span
                              aria-hidden="true"
                              style={swatchFill(p.scheme)}
                              className={cn("size-full rounded-full ring-1 ring-foreground/10 ring-inset", fillClass)}
                            />
                          </>
                        )}
                      </RadioButton>
                    </RadioField>
                  ))}
                </RadioGroup>
                <PopoverTrigger
                  isOpen={open}
                  onOpenChange={(next) => {
                    setOpen(next);
                    if (next && custom && choice.kind !== "custom") apply({ kind: "custom", hex: custom });
                  }}
                >
                  <AriaButton aria-label={custom ? `Custom colour, ${custom}` : "Custom colour"} className={circle}>
                    {choice.kind === "custom" && <Ring live={ready} />}
                    {customScheme ? (
                      <span
                        aria-hidden="true"
                        style={swatchFill(customScheme)}
                        className={cn("size-full rounded-full ring-1 ring-foreground/10 ring-inset", fillClass)}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="grid size-full place-items-center rounded-full border border-dashed border-border-strong text-muted-foreground transition-colors duration-150 group-data-[hovered]:text-foreground"
                      >
                        <Plus className="size-4" />
                      </span>
                    )}
                  </AriaButton>
                  <Popover aria-label="Custom colour" placement="bottom">
                    <ColorPickerPanel
                      value={seed}
                      presets={[]}
                      onChange={(color) => {
                        const hex = color.toString("hex").toUpperCase();
                        setCustom(hex);
                        apply({ kind: "custom", hex });
                      }}
                    />
                  </Popover>
                </PopoverTrigger>
              </div>
            </LayoutGroup>
            <p className="min-w-0">
              <span className="block text-sm leading-5 font-medium text-foreground">{current.name}</span>
              <span className="block font-mono text-xs leading-4 text-muted-foreground">{current.hex}</span>
            </p>
          </div>

          <p className="mt-6 text-sm leading-5 text-muted-foreground">
            {ratio == null ? (
              "\u00a0"
            ) : (
              <>
                <span className="font-medium text-foreground tabular-nums">{ratio.toFixed(1)} to 1</span> against its
                text
              </>
            )}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              iconStart={<MorphIcon shapes={morphIcons.copyCheck} shape={copied === "theme" ? "check" : "copy"} />}
              onPress={() => copy(css, "theme", "the theme CSS")}
            >
              Copy theme CSS
            </Button>
            <Button variant="ghost" isDisabled={isWater} onPress={() => apply(WATER)}>
              Reset to water
            </Button>
          </div>
        </div>

        <Booking />
      </div>

      <CodeBlock language="css" code={css} className="mt-10" />
      <p className="mt-3 text-[13px] leading-5 text-muted-foreground">
        Paste it after the theme import. Dark stays neutral.
      </p>
      {live}
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  );
}

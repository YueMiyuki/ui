"use client";

import { Check, Phone, TrainFront } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Avatar, AvatarGroup } from "@/components/miyuki-ui/avatar";
import { Badge } from "@/components/miyuki-ui/badge";
import { Button } from "@/components/miyuki-ui/button";
import { HalftoneWave } from "@/components/miyuki-ui/halftone-wave";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { avatar } from "@/registry/lib/art";

const card = "w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-sm @min-[720px]:max-w-none";

const bars = (() => {
  const rng = createRng("kiso-0840");
  return Array.from({ length: 44 }, () => ({ bar: rng.pick([1, 1, 2, 3]), gap: rng.pick([1, 1, 2]) }));
})();

const crew = [
  { name: "Mio Hayashi", short: "Mio", note: "Speaking" },
  { name: "Ren Kobayashi", short: "Ren", note: "Muted" },
  { name: "Sora Endo", short: "Sora", note: "Sharing the map" },
];

function Head({ title, note, aside }: { title: string; note: string; aside?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-display text-lg leading-6 font-semibold tracking-[-0.01em] [text-box:trim-start_cap_alphabetic]">
          {title}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </div>
      {aside}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 first:border-t">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Ticket() {
  const [state, setState] = useState<"ticket" | "pass">("ticket");
  return (
    <HalftoneWave swapKey={state} className={card}>
      {state === "ticket" ? (
        <div>
          <Head
            title="Kiso line"
            note="08:40 from Matsumoto"
            aside={<TrainFront aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
          />
          <dl className="mt-5 text-sm">
            <Row label="Passenger" value="Aiko Tanaka" />
            <Row label="Seat" value="Car 4, window 12A" />
            <Row label="Bags" value="1 ski bag" />
          </dl>
          <Button variant="brand" className="mt-5 w-full" onPress={() => setState("pass")}>
            Confirm seat
          </Button>
        </div>
      ) : (
        <div>
          <Head
            title="Boarding pass"
            note="Kiso line, 08:40"
            aside={
              <Badge tone="success" icon={<Check />}>
                Confirmed
              </Badge>
            }
          />
          <dl className="mt-5 grid grid-cols-3 gap-3">
            {[
              ["Platform", "3"],
              ["Car", "4"],
              ["Seat", "12A"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1.5 font-display text-2xl leading-none font-semibold tracking-[-0.02em] tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 border-t border-dashed border-border-strong pt-5">
            <div role="img" aria-label="Bar code for seat 12A" className="flex h-12">
              {bars.map(({ bar, gap }, i) => (
                <span key={i} className="flex" style={{ flexGrow: bar + gap }}>
                  <span className="bg-foreground" style={{ flexGrow: bar }} />
                  <span style={{ flexGrow: gap }} />
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 -mb-[11px] flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-muted-foreground">Aiko Tanaka, 1 ski bag</p>
            <Button variant="ghost" size="sm" className="-me-2.5" onPress={() => setState("ticket")}>
              Change seat
            </Button>
          </div>
        </div>
      )}
    </HalftoneWave>
  );
}

function Bulletin() {
  const [state, setState] = useState<"draft" | "live">("draft");
  return (
    <HalftoneWave swapKey={state} colors={["var(--chart-5)", "var(--chart-4)"]} className={card}>
      {state === "draft" ? (
        <div>
          <Head title="Avalanche bulletin" note="Issue 38, Hakuba valley" aside={<Badge>Draft</Badge>} />
          <p className="mt-5 text-xs text-muted-foreground">Changes</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>Danger raised to 3 above 1,800 m</li>
            <li>Wind slab on north and east slopes</li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">Checks</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {["Reviewed by Lars Eriksen", "Snow pits from 06:30 attached"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 shrink-0 text-success" />
                {item}
              </li>
            ))}
          </ul>
          <Button className="mt-5 w-full" onPress={() => setState("live")}>
            Publish
          </Button>
        </div>
      ) : (
        <div>
          <Head
            title="Live since 08:05"
            note="Avalanche bulletin, issue 38"
            aside={
              <Badge tone="success" dot>
                Live
              </Badge>
            }
          />
          <dl className="mt-5 grid grid-cols-3 gap-3">
            {[
              ["1,284", "Readers"],
              ["6 of 6", "Lift desks"],
              ["3", "Patrol teams"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1.5 font-display text-2xl leading-none font-semibold tracking-[-0.02em] tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm">Lars Eriksen read it at 08:07 and closed the Happo ridge gate.</p>
          <div className="mt-3 -mb-[11px] flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-muted-foreground">Next issue at 16:00</p>
            <Button variant="ghost" size="sm" className="-me-2.5" onPress={() => setState("draft")}>
              Back to draft
            </Button>
          </div>
        </div>
      )}
    </HalftoneWave>
  );
}

function Call() {
  const [state, setState] = useState<"waiting" | "joined">("waiting");
  return (
    <HalftoneWave swapKey={state} colors={["var(--chart-3)", "var(--chart-6)", "var(--brand)"]} className={card}>
      {state === "waiting" ? (
        <div>
          <Head title="Route planning" note="Mio, Ren and Sora are waiting" />
          <div className="mt-5 rounded-lg bg-muted p-3 text-sm [text-box:trim-both_cap_alphabetic]">
            <p className="font-medium">Hakuba to Nozawa on skis</p>
            <p className="mt-1 text-pretty text-muted-foreground">Overnight at the Kayano hut.</p>
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <AvatarGroup size="sm" className="shrink-0">
              {crew.map((p) => (
                <Avatar key={p.short} name={p.name} src={avatar(p.short.toLowerCase())} />
              ))}
            </AvatarGroup>
            <p className="text-[13px] text-muted-foreground">Started 6 minutes ago</p>
          </div>
          <Button className="mt-5 w-full" iconStart={<Phone />} onPress={() => setState("joined")}>
            Join
          </Button>
        </div>
      ) : (
        <div>
          <Head title="You are in" note="Route planning with Mio, Ren and Sora" />
          <ul className="mt-5 space-y-3">
            {crew.map((p) => (
              <li key={p.short} className="flex items-center gap-3">
                <Avatar size="md" name={p.name} src={avatar(p.short.toLowerCase())} />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-[13px] text-muted-foreground">{p.note}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 -mb-[11px] flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-muted-foreground">You joined at 08:12</p>
            <Button variant="ghost" size="sm" className="-me-2.5" onPress={() => setState("waiting")}>
              Leave call
            </Button>
          </div>
        </div>
      )}
    </HalftoneWave>
  );
}

export default function HalftoneWaveDemo() {
  return (
    <div className="@container w-full max-w-5xl">
      <div className="grid grid-cols-1 items-start justify-items-center gap-4 @min-[720px]:grid-cols-3">
        <Ticket />
        <Bulletin />
        <Call />
      </div>
    </div>
  );
}

"use client";

import { CloudSnow } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { ClickGuard } from "@/components/miyuki-ui/click-guard";
import { usePointerMotion } from "@/components/miyuki-ui/pointer-intent";
import { Segment, SegmentedControl } from "@/components/miyuki-ui/segmented-control";
import { cn } from "@/lib/utils";

const bookings = [
  { id: "nozawa", place: "Ryokan, Nozawa", when: "12 – 14 Jan · 2 guests" },
  { id: "hakuba", place: "Ridge hut, Hakuba", when: "19 – 22 Jan · 4 guests" },
  { id: "otaru", place: "Guesthouse, Otaru", when: "2 – 4 Feb · 2 guests" },
  { id: "kiso", place: "Post town inn, Kiso", when: "15 – 16 Feb · 1 guest" },
];

const invite = "Go to cancel a booking. A notice drops in as you arrive and the list moves under the pointer.";

export default function ClickGuardDemo() {
  const [guard, setGuard] = useState(true);
  const [caught, setCaught] = useState(0);
  const [notice, setNotice] = useState(false);
  const [cancelled, setCancelled] = useState<string[]>([]);
  const [note, setNote] = useState(invite);
  const card = useRef<HTMLDivElement>(null);
  const ready = useRef(true);
  const shifted = useRef(0);
  const timer = useRef(0);

  const arrive = (x: number, y: number, speed: number) => {
    const hit = document.elementFromPoint(x, y)?.closest("[data-booking-cancel]");
    if (!hit || !card.current?.contains(hit)) {
      if (!notice) ready.current = true;
      return;
    }
    if (!ready.current || notice || speed > 260) return;
    ready.current = false;
    shifted.current = performance.now();
    setNotice(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(false), 1800);
  };

  usePointerMotion({
    onMove: (m) => arrive(m.x, m.y, m.speed),
    onRest: (m) => arrive(m.x, m.y, 0),
  });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const press = (what: string, ids: string[]) => {
    const slip = performance.now() - shifted.current < 700;
    setCancelled((c) => Array.from(new Set([...c, ...ids])));
    setNote(slip ? `${what} cancelled by accident. Restore, then try with the guard on.` : `${what} cancelled.`);
  };

  const guarded = (what: string) => () => {
    setCaught((n) => n + 1);
    setNote(`Caught. That press landed on ${what}, which had just slid under the pointer.`);
  };

  const left = bookings.filter((b) => !cancelled.includes(b.id));

  return (
    <div className={cn("flex w-full max-w-lg flex-col gap-4", !notice && "pb-15")}>
      <div className="flex items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          aria-label="Click guard"
          selectedKeys={[guard ? "on" : "off"]}
          onSelectionChange={(keys) => setGuard(keys.has("on"))}
        >
          <Segment id="on">Guard on</Segment>
          <Segment id="off">Guard off</Segment>
        </SegmentedControl>
        <p className="text-[13px] text-muted-foreground tabular-nums">
          {caught} {caught === 1 ? "click" : "clicks"} caught
        </p>
      </div>
      <div ref={card} className="rounded-xl border border-border bg-card shadow-sm">
        {notice && (
          <div className="mx-3 mt-3 flex h-12 items-center gap-2.5 rounded-lg bg-warning-soft px-3 text-[13px] text-warning-strong transition-opacity duration-200 starting:opacity-0">
            <CloudSnow aria-hidden="true" className="size-4 shrink-0" />
            <span>Snow chains needed on the Nozawa road from 18:00.</span>
          </div>
        )}
        <div className="flex h-15 items-center gap-3 px-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-foreground">Upcoming stays</h3>
            <p className="text-[13px] text-muted-foreground">
              {left.length === 0
                ? "Nothing booked"
                : `${left.length + (left.length === 1 ? " booking" : " bookings")} this winter`}
            </p>
          </div>
          {left.length > 0 ? (
            <ClickGuard disabled={!guard} onGuard={guarded("Cancel all")}>
              <Button
                size="sm"
                variant="secondary"
                data-booking-cancel=""
                onPress={() =>
                  press(
                    "Every booking",
                    bookings.map((b) => b.id),
                  )
                }
              >
                Cancel all
              </Button>
            </ClickGuard>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                setCancelled([]);
                setNote(invite);
              }}
            >
              Restore all
            </Button>
          )}
        </div>
        <ul>
          {bookings.map((b) => {
            const gone = cancelled.includes(b.id);
            return (
              <li key={b.id} className="flex h-15 items-center gap-3 border-t border-border px-4">
                <div className="min-w-0 flex-1">
                  <p
                    className={
                      gone ? "text-sm text-muted-foreground line-through" : "text-sm font-medium text-foreground"
                    }
                  >
                    {b.place}
                  </p>
                  <p className="text-[13px] text-muted-foreground">{gone ? "Cancelled" : b.when}</p>
                </div>
                {gone ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      setCancelled((c) => c.filter((id) => id !== b.id));
                      setNote(invite);
                    }}
                  >
                    Restore
                  </Button>
                ) : (
                  <ClickGuard disabled={!guard} onGuard={guarded(b.place)}>
                    <Button size="sm" variant="secondary" data-booking-cancel="" onPress={() => press(b.place, [b.id])}>
                      Cancel booking
                    </Button>
                  </ClickGuard>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <p aria-live="polite" className="min-h-10 text-center text-[13px] leading-5 text-muted-foreground">
        {note}
      </p>
    </div>
  );
}

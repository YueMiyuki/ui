"use client";

import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { Popconfirm } from "@/components/miyuki-ui/popconfirm";

const bookings = [
  { id: "nozawa", place: "Ryokan, Nozawa", dates: "12 – 14 Jan", guests: "2 guests", deposit: "¥8,400" },
  { id: "hakuba", place: "Ridge hut, Hakuba", dates: "19 – 22 Jan", guests: "4 guests", deposit: "¥6,200" },
  { id: "otaru", place: "Guesthouse, Otaru", dates: "2 – 4 Feb", guests: "2 guests", deposit: "¥5,800" },
];

export default function PopconfirmDemo() {
  const [cancelled, setCancelled] = useState<string[]>([]);

  return (
    <ul className="w-full max-w-md rounded-xl border border-border bg-card shadow-sm">
      {bookings.map((b) => {
        const gone = cancelled.includes(b.id);
        return (
          <li key={b.id} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
            <div className="min-w-0 flex-1">
              <p
                className={
                  gone
                    ? "text-sm text-muted-foreground line-through [text-box:trim-start_cap_alphabetic]"
                    : "text-sm font-medium text-foreground [text-box:trim-start_cap_alphabetic]"
                }
              >
                {b.place}
              </p>
              <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums [text-box:trim-end_cap_alphabetic]">
                {gone ? `Cancelled · ${b.deposit} refunded` : `${b.dates} · ${b.guests}`}
              </p>
            </div>
            {gone ? (
              <Button size="sm" variant="ghost" onPress={() => setCancelled((c) => c.filter((id) => id !== b.id))}>
                Restore
              </Button>
            ) : (
              <Popconfirm
                tone="destructive"
                title="Cancel this booking?"
                description={`${b.place}, ${b.dates}. The deposit of ${b.deposit} is refunded within five days.`}
                confirmLabel="Cancel booking"
                cancelLabel="Keep it"
                onConfirm={() => setCancelled((c) => [...c, b.id])}
              >
                <Button size="sm" variant="secondary">
                  Cancel
                </Button>
              </Popconfirm>
            )}
          </li>
        );
      })}
    </ul>
  );
}

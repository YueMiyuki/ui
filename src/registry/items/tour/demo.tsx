"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { Tour, type TourStep } from "@/components/miyuki-ui/tour";
import { people } from "@/registry/lib/data";

const steps: TourStep[] = [
  {
    target: "[data-tour='occupancy']",
    title: "Rooms tonight",
    description: "How many of the 24 rooms are taken tonight. It changes as guests check in and out.",
  },
  {
    target: "[data-tour='arrivals']",
    title: "Arrivals today",
    description: "Everyone due to check in today, in the order they are expected. Press a guest to open the booking.",
  },
  {
    target: "[data-tour='search']",
    title: "Find a booking",
    description: "Search by guest name, room or booking number. Past stays are included.",
  },
  {
    target: "[data-tour='new']",
    title: "New booking",
    description: "Take a booking at the desk or by phone. The room is held for 20 minutes while you fill it in.",
  },
];

const stats = [
  { label: "Rooms tonight", value: "18", unit: "of 24", note: "6 rooms still free", tour: "occupancy" },
  { label: "Arrivals", value: "7", unit: "guests", note: "3 still on the way" },
  { label: "Departures", value: "5", unit: "guests", note: "All checked out by 10:40" },
];

const arrivals = [
  { person: people[0], room: "Room 204", stay: "2 nights", time: "15:00", paid: true },
  { person: people[7], room: "Room 112", stay: "4 nights", time: "16:30", paid: false },
  { person: people[10], room: "Garden suite", stay: "1 night", time: "17:15", paid: true },
  { person: people[5], room: "Room 208", stay: "3 nights", time: "19:40", paid: true },
];

export default function TourDemo() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl leading-7 font-semibold tracking-[-0.01em]">Bookings</h2>
          <p className="text-sm text-muted-foreground">Ryokan Shizuku, Nozawa · Thursday 12 February</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onPress={() => setOpen(true)}>
            Take the tour
          </Button>
          <Button data-tour="new" iconStart={<Plus />}>
            New booking
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            data-tour={stat.tour}
            className="rounded-xl border border-border bg-card p-4 shadow-xs [text-box:trim-both_cap_alphabetic]"
          >
            <p className="text-[13px] text-muted-foreground">{stat.label}</p>
            <p className="mt-2 text-2xl leading-8 font-semibold tracking-[-0.02em] tabular-nums">
              {stat.value}{" "}
              <span className="text-sm font-normal tracking-normal text-muted-foreground">{stat.unit}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{stat.note}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-xl border border-border bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <h3 className="text-sm font-semibold [text-box:trim-both_cap_alphabetic]">Arrivals today</h3>
          <label
            data-tour="search"
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-input bg-card ps-2.5 pe-3 shadow-xs focus-within:border-brand focus-within:ring-[3px] focus-within:ring-ring sm:w-64"
          >
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              aria-label="Search guests"
              placeholder="Search guests"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>
        <ul data-tour="arrivals" className="divide-y divide-border">
          {arrivals.map(({ person, room, stay, time, paid }) => (
            <li key={person.handle} className="flex items-center gap-3 px-4 py-3">
              <img src={person.avatar} alt="" className="size-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm leading-5 font-medium">{person.name}</p>
                <p className="truncate text-xs leading-4 text-muted-foreground">
                  {room} · {stay}
                </p>
              </div>
              <span
                className={
                  paid
                    ? "rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success-strong"
                    : "rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning-strong"
                }
              >
                {paid ? "Paid" : "Deposit"}
              </span>
              <span className="w-12 text-end text-sm tabular-nums text-muted-foreground">{time}</span>
            </li>
          ))}
        </ul>
      </section>

      <Tour steps={steps} open={open} onOpenChange={setOpen} />
    </div>
  );
}

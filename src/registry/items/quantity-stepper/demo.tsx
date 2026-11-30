"use client";

import { useState } from "react";
import { QuantityStepper, RollingNumber } from "@/components/miyuki-ui/quantity-stepper";

const yen: Intl.NumberFormatOptions = { style: "currency", currency: "JPY" };
const PASS = 7500;
const HELMET = 1500;

const count = (set: (n: number) => void) => (n: number) => set(Number.isNaN(n) ? 0 : n);

export default function QuantityStepperDemo() {
  const [passes, setPasses] = useState(2);
  const [helmets, setHelmets] = useState(1);

  const lines = [
    {
      name: "Day lift pass",
      detail: "Adult, ¥7,500 each",
      label: "Day lift passes",
      value: passes,
      set: setPasses,
      price: PASS,
      max: 8,
    },
    {
      name: "Rental helmet",
      detail: "Returned by 16:30, ¥1,500 each",
      label: "Rental helmets",
      value: helmets,
      set: setHelmets,
      price: HELMET,
      max: 4,
    },
  ];

  return (
    <div className="w-full max-w-[480px] rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-0.5 p-5">
        <h3 className="text-[15px] font-semibold text-foreground [text-box:trim-start_cap_alphabetic]">Basket</h3>
        <p className="text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">
          Hakuba Happo-one, Saturday 14 February
        </p>
      </div>
      <ul className="divide-y divide-border border-y border-border">
        {lines.map((line) => (
          <li key={line.name} className="flex items-center gap-4 px-5 py-3.5">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground [text-box:trim-start_cap_alphabetic]">
                {line.name}
              </span>
              <span className="text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">
                {line.detail}
              </span>
            </div>
            <QuantityStepper
              aria-label={line.label}
              value={line.value}
              onChange={count(line.set)}
              maxValue={line.max}
            />
            <RollingNumber
              value={line.value * line.price}
              formatOptions={yen}
              className="hidden w-[76px] justify-end text-sm text-foreground sm:inline-flex"
            />
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between px-5 py-4">
        <span className="text-sm text-muted-foreground">Total</span>
        <RollingNumber
          value={passes * PASS + helmets * HELMET}
          formatOptions={yen}
          className="font-display text-2xl font-semibold tracking-tight text-foreground"
        />
      </div>
    </div>
  );
}

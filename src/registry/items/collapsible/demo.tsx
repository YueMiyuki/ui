"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/miyuki-ui/collapsible";

const fares = [
  { label: "Basic fare, 2 adults", amount: "¥5,720" },
  { label: "Limited express, reserved", amount: "¥3,700" },
  { label: "Ski bags, 2", amount: "¥660" },
  { label: "Web booking discount", amount: "−¥940" },
];

const line = "[text-box:trim-both_cap_alphabetic]";

export default function CollapsibleDemo() {
  return (
    <div className="w-full max-w-md">
      <p className={`font-medium ${line}`}>Sapporo to Niseko</p>
      <p className={`mt-2.5 text-sm text-muted-foreground ${line}`}>Limited Express Niseko 3, Saturday 14 February</p>
      <Collapsible defaultOpen className="mt-5 border-y border-border">
        <CollapsibleTrigger meta="¥9,140">Fare for 2 adults</CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="flex flex-col gap-3 pt-1">
            {fares.map((fare) => (
              <li key={fare.label} className="flex justify-between gap-4">
                <span className={line}>{fare.label}</span>
                <span className={`text-foreground tabular-nums ${line}`}>{fare.amount}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3.5 flex justify-between gap-4 border-t border-border pt-3.5 font-medium text-foreground">
            <span className={line}>Total</span>
            <span className={`tabular-nums ${line}`}>¥9,140</span>
          </p>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

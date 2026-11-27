"use client";

import { useState } from "react";
import { DetentDial } from "@/components/miyuki-ui/detent-dial";

const teas = [
  { name: "Gyokuro", note: "shaded green tea, slow and sweet", temp: 60, minutes: 2 },
  { name: "Sencha", note: "the everyday green tea of Shizuoka", temp: 75, minutes: 1 },
  { name: "Genmaicha", note: "green tea with roasted rice", temp: 85, minutes: 3 },
  { name: "White peony", note: "loose buds and leaves, pale and soft", temp: 80, minutes: 5 },
  { name: "Oolong", note: "half-oxidised leaves from the hills", temp: 90, minutes: 4 },
  { name: "Hojicha", note: "roasted stems, warm and low in caffeine", temp: 100, minutes: 1 },
  { name: "Black tea", note: "a strong cup for a cold morning", temp: 95, minutes: 4 },
  { name: "Rooibos", note: "red bush, brewed long", temp: 100, minutes: 7 },
];

function suit(temp: number, minutes: number) {
  return teas.reduce((best, tea) => {
    const d = Math.abs(tea.temp - temp) / 10 + Math.abs(tea.minutes - minutes) / 1.5;
    const b = Math.abs(best.temp - temp) / 10 + Math.abs(best.minutes - minutes) / 1.5;
    return d < b ? tea : best;
  });
}

export default function DetentDialDemo() {
  const [temp, setTemp] = useState(85);
  const [steep, setSteep] = useState(3);
  const tea = suit(temp, steep);

  return (
    <div className="flex flex-col items-center gap-7">
      <div className="flex items-start gap-8 sm:gap-14">
        <DetentDial
          label="Temperature"
          minValue={60}
          maxValue={100}
          step={5}
          value={temp}
          onChange={setTemp}
          formatOptions={{ style: "unit", unit: "celsius" }}
          size={136}
          sound
        />
        <DetentDial
          label="Steep"
          minValue={1}
          maxValue={8}
          value={steep}
          onChange={setSteep}
          formatOptions={{ style: "unit", unit: "minute", unitDisplay: "short" }}
          size={136}
          sound
        />
      </div>
      <p aria-live="polite" className="max-w-[320px] text-center text-[13px] text-muted-foreground">
        Suits <span className="font-medium text-foreground">{tea.name}</span>, {tea.note}.
      </p>
    </div>
  );
}

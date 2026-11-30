"use client";

import { NumberField } from "@/components/miyuki-ui/number-field";

export default function NumberFieldScrubDemo() {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-3">
        <NumberField
          label="Water"
          defaultValue={75}
          minValue={50}
          maxValue={100}
          formatOptions={{ style: "unit", unit: "celsius" }}
          description="Sencha likes 70 to 80 °C."
        />
        <NumberField
          label="Steeping time"
          defaultValue={90}
          minValue={10}
          maxValue={600}
          step={5}
          formatOptions={{ style: "unit", unit: "second" }}
          description="Shorter for the second pot."
        />
        <NumberField
          label="Leaves"
          defaultValue={4}
          minValue={1}
          maxValue={20}
          step={0.5}
          formatOptions={{ style: "unit", unit: "gram" }}
          description="About 4 g for 200 ml."
        />
      </div>
      <p className="text-[13px] text-muted-foreground">
        Drag a label sideways to change its value. Hold Shift to move faster, Alt to move slower.
      </p>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/miyuki-ui/field";
import { Input } from "@/components/miyuki-ui/input";
import { Select, SelectItem } from "@/components/miyuki-ui/select";
import { Slider } from "@/components/miyuki-ui/slider";
import { Switch } from "@/components/miyuki-ui/switch";

const regions = [
  { id: "niseko", name: "Niseko, Hokkaido" },
  { id: "hakuba", name: "Hakuba, Nagano" },
  { id: "nozawa", name: "Nozawa, Nagano" },
  { id: "kiso", name: "Kiso, Nagano" },
  { id: "aomori", name: "Aomori" },
];

export default function FieldDemo() {
  const [distance, setDistance] = useState(14);

  return (
    <form className="w-full max-w-lg" onSubmit={(event) => event.preventDefault()}>
      <FieldGroup>
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
          <Field>
            <FieldLabel>Display name</FieldLabel>
            <FieldControl>
              <Input defaultValue="Aiko Tanaka" autoComplete="name" />
            </FieldControl>
            <FieldDescription>Shown on trip reports.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Home mountains</FieldLabel>
            <FieldControl>
              <Select defaultValue="niseko" items={regions}>
                {(region) => <SelectItem id={region.id}>{region.name}</SelectItem>}
              </Select>
            </FieldControl>
            <FieldDescription>Sets the forecasts you see first.</FieldDescription>
          </Field>
        </div>
        <Field>
          <div className="flex items-baseline justify-between gap-4">
            <FieldLabel>A comfortable day</FieldLabel>
            <span aria-hidden="true" className="text-sm text-muted-foreground tabular-nums">
              {distance} km
            </span>
          </div>
          <FieldControl>
            <Slider
              showValue={false}
              minValue={4}
              maxValue={30}
              value={distance}
              onChange={setDistance}
              formatOptions={{ style: "unit", unit: "kilometer" }}
            />
          </FieldControl>
          <FieldDescription>Route suggestions stay within this distance.</FieldDescription>
        </Field>
        <div className="flex flex-col gap-4">
          <FieldSeparator />
          <Field orientation="horizontal">
            <FieldLabel>Show me on the hut map</FieldLabel>
            <FieldDescription>Members on the same ridge can see where you are staying.</FieldDescription>
            <FieldControl>
              <Switch defaultSelected />
            </FieldControl>
          </Field>
          <FieldSeparator />
          <Field orientation="horizontal">
            <FieldLabel>Conditions by email</FieldLabel>
            <FieldDescription>A short snow and avalanche report every Friday at six.</FieldDescription>
            <FieldControl>
              <Switch />
            </FieldControl>
          </Field>
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" type="reset">
            Discard
          </Button>
          <Button type="submit">Save profile</Button>
        </div>
      </FieldGroup>
    </form>
  );
}

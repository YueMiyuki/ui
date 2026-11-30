"use client";

import { useState } from "react";
import { Checkbox, CheckboxGroup } from "@/components/miyuki-ui/checkbox";
import { TextField } from "@/components/miyuki-ui/input";
import { Select, SelectItem } from "@/components/miyuki-ui/select";
import { Step, Stepper, StepperActions, StepperPanel } from "@/components/miyuki-ui/stepper";

const stations = [
  { id: "niseko", name: "Niseko Annupuri, 1,308 m" },
  { id: "hakuba", name: "Hakuba Happo-one, 1,831 m" },
  { id: "nozawa", name: "Nozawa Onsen, 1,650 m" },
  { id: "aomori", name: "Hakkōda, Aomori, 1,324 m" },
];

export default function StepperVerticalDemo() {
  const [done, setDone] = useState(false);

  return (
    <div className="w-full max-w-3xl">
      <Stepper orientation="vertical">
        <Step id="details" title="Your details" description="Name and email" />
        <Step id="station" title="Home station" description="Where your forecast starts" />
        <Step id="alerts" title="Alerts" description="What is worth waking for" optional />
        <Step id="team" title="Your team" description="Share the forecast" optional />
        <StepperPanel id="details">
          <div className="flex flex-col gap-4">
            <TextField label="Full name" defaultValue="Yuna Sato" autoComplete="name" />
            <TextField
              label="Email"
              type="email"
              defaultValue="yuna@hoshizora.example"
              autoComplete="email"
              description="Forecasts and alerts are sent here."
            />
          </div>
        </StepperPanel>
        <StepperPanel id="station">
          <Select
            label="Weather station"
            items={stations}
            defaultValue="niseko"
            description="Snow depth, wind and freezing level are read from this station every ten minutes."
          >
            {(item) => <SelectItem id={item.id}>{item.name}</SelectItem>}
          </Select>
        </StepperPanel>
        <StepperPanel id="alerts">
          <CheckboxGroup label="Tell me when" defaultValue={["snow", "avalanche"]}>
            <Checkbox value="snow" description="More than 30 cm in twelve hours.">
              Heavy snow is on the way
            </Checkbox>
            <Checkbox value="avalanche" description="Danger reaches considerable or higher.">
              The avalanche danger rises
            </Checkbox>
            <Checkbox value="wind" description="Gusts over 60 km/h at the summit.">
              The lifts may stop for wind
            </Checkbox>
          </CheckboxGroup>
        </StepperPanel>
        <StepperPanel id="team">
          {done ? (
            <p className="text-sm leading-6 text-foreground">
              Your account is ready. The first forecast for Niseko Annupuri arrives at 5:30 tomorrow morning.
            </p>
          ) : (
            <TextField
              label="Invite by email"
              placeholder="aiko@kitakaze.example, lars@kitakaze.example"
              description="Separate addresses with commas. You can invite people later from Settings."
            />
          )}
        </StepperPanel>
        <StepperActions finishLabel="Create account" onFinish={() => setDone(true)} />
      </Stepper>
    </div>
  );
}

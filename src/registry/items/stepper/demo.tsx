"use client";

import { useState } from "react";
import { Checkbox, CheckboxGroup } from "@/components/miyuki-ui/checkbox";
import { TextField } from "@/components/miyuki-ui/input";
import { NumberField } from "@/components/miyuki-ui/number-field";
import { Select, SelectItem } from "@/components/miyuki-ui/select";
import { Step, Stepper, StepperActions, StepperPanel } from "@/components/miyuki-ui/stepper";

const arrivals = [
  { id: "6", name: "Friday 6 February" },
  { id: "7", name: "Saturday 7 February" },
  { id: "8", name: "Sunday 8 February" },
  { id: "9", name: "Monday 9 February" },
];

const ROOM = 18400;
const BREAKFAST = 2200;
const ONSEN = 3800;
const LATE = 1500;

const yen = (n: number) => `¥${n.toLocaleString("en-US")}`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function StepperDemo() {
  const [arrival, setArrival] = useState("6");
  const [nights, setNights] = useState(3);
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [extras, setExtras] = useState<string[]>(["breakfast"]);
  const [booked, setBooked] = useState(false);

  const day = Number(arrival);
  const guests = adults + kids;
  const total =
    ROOM * nights +
    (extras.includes("breakfast") ? BREAKFAST * guests * nights : 0) +
    (extras.includes("onsen") ? ONSEN : 0) +
    (extras.includes("late") ? LATE : 0);

  return (
    <div className="w-full max-w-2xl rounded-xl border border-border bg-card p-6 shadow-sm">
      <Stepper>
        <Step id="dates" title="Dates" description={`${day}–${day + nights} Feb`} />
        <Step id="guests" title="Guests" description={`${guests} ${guests === 1 ? "guest" : "guests"}`} />
        <Step id="extras" title="Extras" optional />
        <Step id="pay" title="Pay" description={yen(total)} />
        <StepperPanel id="dates">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Arrival" items={arrivals} value={arrival} onChange={(key) => setArrival(String(key))}>
              {(item) => <SelectItem id={item.id}>{item.name}</SelectItem>}
            </Select>
            <NumberField
              label="Nights"
              minValue={1}
              maxValue={14}
              value={nights}
              onChange={setNights}
              description="Check-in from 15:00, check-out by 10:00."
            />
          </div>
        </StepperPanel>
        <StepperPanel id="guests">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Adults" minValue={1} maxValue={6} value={adults} onChange={setAdults} />
            <NumberField
              label="Children"
              minValue={0}
              maxValue={4}
              value={kids}
              onChange={setKids}
              description="Under twelve, futons laid in your room."
            />
          </div>
        </StepperPanel>
        <StepperPanel id="extras">
          <CheckboxGroup label="Add to your stay" value={extras} onChange={setExtras}>
            <Checkbox value="breakfast" description={`${yen(BREAKFAST)} a guest each morning, served from 7:00.`}>
              Breakfast in the dining room
            </Checkbox>
            <Checkbox value="onsen" description={`${yen(ONSEN)}, fifty minutes on your first evening.`}>
              Private outdoor bath
            </Checkbox>
            <Checkbox value="late" description={`${yen(LATE)}, keep the room until noon.`}>
              Late check-out
            </Checkbox>
          </CheckboxGroup>
        </StepperPanel>
        <StepperPanel id="pay">
          {booked ? (
            <p className="text-sm leading-6 text-foreground [text-box:trim-end_cap_alphabetic]">
              Booked. Ryokan Shizuku in Nozawa expects you on {arrivals.find((a) => a.id === arrival)?.name} after
              three. The confirmation is on its way to aiko@kitakaze.example.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name on card" defaultValue="Aiko Tanaka" autoComplete="cc-name" />
              <TextField label="Card number" defaultValue="4242 4242 4242 4242" autoComplete="cc-number" />
              <TextField label="Expiry" defaultValue="08 / 28" autoComplete="cc-exp" />
              <TextField label="Security code" placeholder="3 digits" autoComplete="cc-csc" />
            </div>
          )}
        </StepperPanel>
        <StepperActions
          finishLabel={`Pay ${yen(total)}`}
          onFinish={async () => {
            await wait(900);
            setBooked(true);
          }}
        />
      </Stepper>
    </div>
  );
}

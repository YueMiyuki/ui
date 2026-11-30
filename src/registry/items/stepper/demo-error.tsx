"use client";

import { useState } from "react";
import { TextField } from "@/components/miyuki-ui/input";
import { Step, Stepper, StepperActions, StepperPanel } from "@/components/miyuki-ui/stepper";

const DECLINED = "4000 0000 0000 0341";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function StepperErrorDemo() {
  const [card, setCard] = useState(DECLINED);
  const [declined, setDeclined] = useState<string | null>(DECLINED);
  const [paid, setPaid] = useState(false);
  const error = declined != null && declined === card;

  return (
    <div className="w-full max-w-2xl rounded-xl border border-border bg-card p-6 shadow-sm">
      <Stepper defaultValue="pay">
        <Step id="seat" title="Seat" description="Car 4, seat 12A" />
        <Step id="passenger" title="Passenger" description="Kenji Mori" />
        <Step id="pay" title="Pay" description={error ? "Card declined" : "¥14,720"} error={error} />
        <StepperPanel id="seat">
          <p className="text-sm leading-6 text-muted-foreground">
            Limited express Hokuto 7, Sapporo 08:31 to Hakodate 12:18. Window seat on the sea side.
          </p>
        </StepperPanel>
        <StepperPanel id="passenger">
          <p className="text-sm leading-6 text-muted-foreground">
            Kenji Mori, adult fare. The ticket is sent to k.mori@northline.example.
          </p>
        </StepperPanel>
        <StepperPanel id="pay">
          {paid ? (
            <p className="text-sm leading-6 text-foreground [text-box:trim-end_cap_alphabetic]">
              Paid. Your ticket for Hokuto 7 is in your email and on the station machines.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <TextField
                label="Card number"
                value={card}
                onChange={setCard}
                autoComplete="cc-number"
                isInvalid={error}
                errorMessage="Your bank declined this card. Try another card, or call the number on its back."
              />
              <TextField label="Expiry" defaultValue="11 / 27" autoComplete="cc-exp" />
            </div>
          )}
        </StepperPanel>
        <StepperActions
          finishLabel="Pay ¥14,720"
          onFinish={async () => {
            await wait(900);
            if (card.replace(/\s/g, "").endsWith("0341")) {
              setDeclined(card);
              return false;
            }
            setPaid(true);
          }}
        />
      </Stepper>
    </div>
  );
}

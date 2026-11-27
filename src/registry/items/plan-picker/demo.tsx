"use client";

import { useState } from "react";
import { PlanOption, PlanPicker } from "@/components/miyuki-ui/plan-picker";

const plans = {
  basic: { name: "Basic", line: "which is free for one hut and up to 40 bookings a month" },
  pro: { name: "Pro", line: "at ¥1,480 a month, billed on the first of each month" },
  team: { name: "Team", line: "at ¥4,800 a month for up to five huts" },
};

export default function PlanPickerDemo() {
  const [plan, setPlan] = useState<keyof typeof plans>("pro");

  return (
    <div className="flex w-full max-w-[760px] flex-col gap-4">
      <PlanPicker aria-label="Plan" value={plan} onChange={(v) => setPlan(v as keyof typeof plans)}>
        <PlanOption value="basic" name="Basic" price="Free" description="One hut and up to 40 bookings a month." />
        <PlanOption
          value="pro"
          name="Pro"
          price="¥1,480"
          period="a month"
          badge="Most huts"
          description="Unlimited bookings, deposits and a waiting list."
        />
        <PlanOption
          value="team"
          name="Team"
          price="¥4,800"
          period="a month"
          description="Up to five huts sharing one calendar and staff logins."
        />
      </PlanPicker>
      <p aria-live="polite" className="text-[13px] text-muted-foreground">
        You are on <span className="font-medium text-foreground">{plans[plan].name}</span>, {plans[plan].line}.
      </p>
    </div>
  );
}

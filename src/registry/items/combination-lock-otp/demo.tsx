"use client";

import { useEffect, useRef, useState } from "react";
import { CombinationLockOTP } from "@/components/miyuki-ui/combination-lock-otp";
import { LinkButton } from "@/components/miyuki-ui/link-button";

const CODE = "507213";

export default function CombinationLockOTPDemo() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const timers = useRef<number[]>([]);
  const latest = useRef("");

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function change(next: string) {
    latest.current = next;
    setValue(next);
    setStatus("idle");
  }

  function complete(full: string) {
    timers.current.push(
      window.setTimeout(() => {
        if (latest.current === full) setStatus(full === CODE ? "success" : "error");
      }, 300),
    );
  }

  function restart() {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
    change("");
  }

  function fill() {
    restart();
    for (let i = 1; i <= CODE.length; i++) {
      timers.current.push(
        window.setTimeout(() => {
          const next = CODE.slice(0, i);
          change(next);
          if (i === CODE.length) complete(next);
        }, i * 110),
      );
    }
  }

  return (
    <div className="flex w-full max-w-[330px] flex-col items-center text-center">
      <h3 className="text-lg font-semibold tracking-tight">Open locker 14</h3>
      <p className="mt-1 text-sm text-muted-foreground">Enter the code from your Niseko rental booking.</p>
      <CombinationLockOTP
        aria-label="Locker code"
        className="mt-6"
        groups={[3, 3]}
        value={value}
        onChange={change}
        onComplete={complete}
        status={status}
        successLabel="Unlocked"
        errorMessage="That code does not match. Check the latest message."
      />
      <p className="mt-5 text-[13px] text-muted-foreground tabular-nums">Locker code: 507 213</p>
      <LinkButton tone="brand" size="sm" className="mt-2" onPress={status === "success" ? restart : fill}>
        {status === "success" ? "Start again" : "Fill it in"}
      </LinkButton>
    </div>
  );
}

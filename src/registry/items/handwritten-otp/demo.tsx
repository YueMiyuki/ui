"use client";

import { useEffect, useRef, useState } from "react";
import { HandwrittenOTP, type HandwrittenOTPStatus } from "@/components/miyuki-ui/handwritten-otp";
import { LinkButton } from "@/components/miyuki-ui/link-button";

const CODE = "318742";

export default function HandwrittenOTPDemo() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<HandwrittenOTPStatus>("idle");
  const timers = useRef<number[]>([]);

  function clear() {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }

  useEffect(() => clear, []);

  function check(code: string) {
    timers.current.push(window.setTimeout(() => setStatus(code === CODE ? "success" : "error"), 300));
  }

  function fill() {
    clear();
    setValue("");
    setStatus("idle");
    if (status === "success") return;
    for (let i = 1; i <= CODE.length; i++) {
      timers.current.push(
        window.setTimeout(() => {
          setValue(CODE.slice(0, i));
          if (i === CODE.length) check(CODE);
        }, i * 110),
      );
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center text-center">
      <h3 className="text-lg font-semibold tracking-tight text-foreground">Confirm your booking</h3>
      <p className="mt-1 text-sm text-muted-foreground">Otaru Tea House sent a code to haruka@shirakaba.example.</p>
      <HandwrittenOTP
        className="mt-4"
        aria-label="Booking code"
        groups={[3, 3]}
        value={value}
        status={status}
        onChange={(next) => {
          clear();
          setValue(next);
          setStatus("idle");
        }}
        onComplete={check}
        errorMessage="That code does not match. Check the latest message."
      />
      <div className="mt-2 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-[13px]">
        <span className="text-muted-foreground tabular-nums">Your code is 318 742</span>
        <LinkButton tone="brand" size="sm" onPress={fill}>
          {status === "success" ? "Start again" : "Fill it in"}
        </LinkButton>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { DotMatrixOTP, type DotMatrixOTPStatus } from "@/components/miyuki-ui/dot-matrix-otp";
import { LinkButton } from "@/components/miyuki-ui/link-button";

const CODE = "284619";

export default function DotMatrixOTPDemo() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<DotMatrixOTPStatus>("idle");
  const latest = useRef("");
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function change(next: string) {
    latest.current = next;
    setValue(next);
    setStatus("idle");
  }

  function verify(code: string) {
    later(() => {
      if (latest.current === code) setStatus(code === CODE ? "success" : "error");
    }, 300);
  }

  function fill() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    change("");
    if (status === "success") return;
    for (let i = 1; i <= CODE.length; i++) {
      later(() => {
        change(CODE.slice(0, i));
        if (i === CODE.length) verify(CODE);
      }, i * 110);
    }
  }

  return (
    <div className="flex flex-col items-center gap-7 text-center">
      <div className="flex flex-col items-center gap-1.5">
        <p className="text-lg font-semibold tracking-tight text-foreground">Check your messages</p>
        <p className="text-sm text-muted-foreground">Kiso Rail sent a sign-in code to 090-4127-3386.</p>
      </div>
      <DotMatrixOTP
        aria-label="Sign-in code"
        groups={[3, 3]}
        value={value}
        status={status}
        onChange={(next) => {
          timers.current.forEach(clearTimeout);
          timers.current = [];
          change(next);
        }}
        onComplete={verify}
        errorMessage="That code does not match. Check the latest message."
        className="items-center"
      />
      <div className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
        <span>Kiso Rail: your code is 284 619</span>
        <LinkButton tone="brand" size="sm" onPress={fill}>
          {status === "success" ? "Start again" : "Fill it in"}
        </LinkButton>
      </div>
    </div>
  );
}

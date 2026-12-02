"use client";

import { useEffect, useRef, useState } from "react";
import { DropletOTP, type DropletOTPStatus } from "@/components/miyuki-ui/droplet-otp";
import { LinkButton } from "@/components/miyuki-ui/link-button";

const CODE = "640951";

export default function DropletOTPDemo() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<DropletOTPStatus>("idle");
  const timers = useRef<number[]>([]);

  function stop() {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }

  useEffect(() => stop, []);

  function check(next: string) {
    timers.current.push(window.setTimeout(() => setStatus(next === CODE ? "success" : "error"), 300));
  }

  function fill() {
    stop();
    setCode("");
    setStatus("idle");
    for (let i = 1; i <= CODE.length; i++) {
      timers.current.push(
        window.setTimeout(() => {
          setCode(CODE.slice(0, i));
          if (i === CODE.length) check(CODE);
        }, 110 * i),
      );
    }
  }

  function restart() {
    stop();
    setCode("");
    setStatus("idle");
  }

  return (
    <div className="flex flex-col items-center gap-7 text-center">
      <div className="flex flex-col items-center gap-1.5">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">Check your messages</h3>
        <p className="text-sm text-muted-foreground">Nozawa Onsen sent a code to 080-5531-2094.</p>
      </div>
      <DropletOTP
        aria-label="Sign-in code"
        groups={[3, 3]}
        value={code}
        status={status}
        onChange={(next) => {
          stop();
          setCode(next);
          setStatus("idle");
        }}
        onComplete={check}
        errorMessage="That code does not match. Check the latest message."
        className="items-center"
      />
      <div className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1">
        <p className="text-[13px] text-muted-foreground">Nozawa Onsen: your code is 640 951</p>
        {status === "success" ? (
          <LinkButton tone="brand" size="sm" onPress={restart}>
            Start again
          </LinkButton>
        ) : (
          <LinkButton tone="brand" size="sm" onPress={fill}>
            Fill it in
          </LinkButton>
        )}
      </div>
    </div>
  );
}

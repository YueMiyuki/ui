"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { FaceUnlock, type FaceUnlockState } from "@/components/miyuki-ui/face-unlock";

export default function FaceUnlockDemo() {
  const [state, setState] = useState<FaceUnlockState>("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
  };

  useEffect(() => clear, []);

  const scan = (result: "success" | "failure") => {
    clear();
    setState("scanning");
    timers.current.push(setTimeout(() => setState(result), 1600));
  };

  return (
    <div className="flex flex-col items-center gap-8">
      <FaceUnlock
        state={state}
        size={72}
        onSettled={() => {
          timers.current.push(setTimeout(() => setState("idle"), 1400));
        }}
      />
      <div className="flex flex-wrap justify-center gap-3">
        <Button onPress={() => scan("success")}>Scan</Button>
        <Button variant="secondary" onPress={() => scan("failure")}>
          Scan a stranger
        </Button>
      </div>
    </div>
  );
}

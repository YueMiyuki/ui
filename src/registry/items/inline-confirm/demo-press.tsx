"use client";

import { Archive } from "lucide-react";
import { InlineConfirm } from "@/components/miyuki-ui/inline-confirm";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function InlineConfirmPressDemo() {
  return (
    <InlineConfirm
      hold={0}
      tone="default"
      icon={<Archive />}
      label="Archive season"
      question="Archive the season?"
      confirmLabel="Archive"
      doneLabel="Archived"
      undoingLabel="Unarchiving"
      onConfirm={() => wait(700)}
      onUndo={() => wait(600)}
    />
  );
}

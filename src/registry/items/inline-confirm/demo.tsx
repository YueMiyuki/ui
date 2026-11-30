"use client";

import { InlineConfirm } from "@/components/miyuki-ui/inline-confirm";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function InlineConfirmDemo() {
  return (
    <InlineConfirm
      label="Delete project"
      question="Delete project?"
      onConfirm={() => wait(900)}
      onUndo={() => wait(700)}
    />
  );
}

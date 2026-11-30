"use client";

import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Link, Share, Underline } from "lucide-react";
import { useState } from "react";
import type { Key } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { Toggle, ToggleGroup, Toolbar, ToolbarSeparator } from "@/components/miyuki-ui/toolbar";
import { cn } from "@/lib/utils";

const alignments = { start: "text-start", center: "text-center", end: "text-end" } as const;

export default function ToolbarDemo() {
  const [marks, setMarks] = useState<Set<Key>>(new Set(["bold"]));
  const [align, setAlign] = useState<Set<Key>>(new Set(["start"]));
  const [linked, setLinked] = useState(true);
  const side = ([...align][0] ?? "start") as keyof typeof alignments;

  return (
    <div className="@container flex w-full max-w-xl flex-col gap-6">
      <Toolbar aria-label="Text formatting" className="w-full">
        <ToggleGroup aria-label="Style" selectionMode="multiple" selectedKeys={marks} onSelectionChange={setMarks}>
          <Toggle id="bold" aria-label="Bold" icon={<Bold />} />
          <Toggle id="italic" aria-label="Italic" icon={<Italic />} />
          <Toggle id="underline" aria-label="Underline" icon={<Underline />} />
        </ToggleGroup>
        <ToolbarSeparator />
        <ToggleGroup
          aria-label="Alignment"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={align}
          onSelectionChange={setAlign}
        >
          <Toggle id="start" aria-label="Align left" icon={<AlignLeft />} />
          <Toggle id="center" aria-label="Align centre" icon={<AlignCenter />} />
          <Toggle id="end" aria-label="Align right" icon={<AlignRight />} />
        </ToggleGroup>
        <ToolbarSeparator />
        <Toggle aria-label="Link" icon={<Link />} isSelected={linked} onChange={setLinked} />
        <Button size="sm" iconStart={<Share />} className="ms-auto @max-sm:w-8 @max-sm:gap-0 @max-sm:px-0">
          <span className="@max-sm:sr-only">Share</span>
        </Button>
      </Toolbar>
      <p
        className={cn(
          "px-1 text-[15px] leading-6 text-foreground",
          alignments[side],
          marks.has("bold") && "font-semibold",
          marks.has("italic") && "italic",
          marks.has("underline") && "underline decoration-1 underline-offset-[3px]",
        )}
      >
        The last train from{" "}
        <span className={cn(linked && "text-brand-strong underline decoration-1 underline-offset-[3px]")}>Otaru</span>{" "}
        leaves at 22:14. Snow is forecast after midnight, so the 6:05 to Sapporo may run a few minutes late.
      </p>
    </div>
  );
}

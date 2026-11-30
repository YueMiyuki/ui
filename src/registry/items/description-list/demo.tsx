"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/miyuki-ui/badge";
import { DescriptionItem, DescriptionList } from "@/components/miyuki-ui/description-list";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { MorphIcon, morphIcons } from "@/components/miyuki-ui/path-morph";
import { Tooltip, TooltipTrigger } from "@/components/miyuki-ui/tooltip";

function Reference({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  }

  return (
    <span className="whitespace-nowrap">
      <span className="font-medium tabular-nums">{value}</span>
      <TooltipTrigger>
        <IconButton
          variant="ghost"
          size="sm"
          aria-label="Copy reference"
          onPress={copy}
          className="-my-2 ms-1.5 size-7 align-middle text-muted-foreground data-[hovered]:text-foreground"
        >
          <MorphIcon shapes={morphIcons.copyCheck} shape={copied ? "check" : "copy"} size={15} />
        </IconButton>
        <Tooltip>Copy reference</Tooltip>
      </TooltipTrigger>
      <span role="status" className="sr-only">
        {copied ? "Reference copied" : ""}
      </span>
    </span>
  );
}

export default function DescriptionListDemo() {
  return (
    <section className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-sm">
      <h3 className="font-medium [text-box:trim-both_cap_alphabetic]">Ryokan Shizuku, Nozawa</h3>
      <p className="mt-2.5 text-[13px] text-muted-foreground [text-box:trim-both_cap_alphabetic]">
        Booked on 2 January for a winter stay
      </p>
      <DescriptionList divided className="mt-6 border-t border-border pt-3.5">
        <DescriptionItem term="Status">
          <Badge tone="success" dot>
            Confirmed
          </Badge>
        </DescriptionItem>
        <DescriptionItem term="Guest">Aiko Tanaka and one adult</DescriptionItem>
        <DescriptionItem term="Stay">Friday 13 to Monday 16 February, 3 nights</DescriptionItem>
        <DescriptionItem term="Room">Garden room with a private cypress bath</DescriptionItem>
        <DescriptionItem term="Reference">
          <Reference value="NZW-48213" />
        </DescriptionItem>
        <DescriptionItem term="Total">¥186,400, paid at check-in</DescriptionItem>
      </DescriptionList>
    </section>
  );
}

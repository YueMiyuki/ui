"use client";

import { type ComponentProps, createContext, type ReactNode, useContext, useId } from "react";
import { cn } from "@/lib/utils";

export type ExclusiveAccordionVariant = "flush" | "separated";

const GroupContext = createContext<{ name?: string; variant: ExclusiveAccordionVariant }>({ variant: "flush" });

export interface ExclusiveAccordionProps extends ComponentProps<"div"> {
  name?: string;
  variant?: ExclusiveAccordionVariant;
}

export function ExclusiveAccordion({
  name,
  variant = "flush",
  className,
  children,
  ...props
}: ExclusiveAccordionProps) {
  const id = useId();

  return (
    <div
      {...props}
      className={cn("flex w-full flex-col", variant === "flush" ? "border-b border-border" : "gap-2", className)}
    >
      <GroupContext value={{ name: name ?? id, variant }}>{children}</GroupContext>
    </div>
  );
}

function PlusMinus() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={cn(
        "size-4 shrink-0 text-muted-foreground transition-colors duration-150",
        "group-hover/trigger:text-foreground group-open/item:text-foreground",
      )}
    >
      <path d="M3 8h10" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      <path
        d="M8 3v10"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        className={cn(
          "origin-center [transform-box:fill-box] transition-transform duration-[180ms] ease-settle",
          "group-open/item:rotate-90 group-open/item:duration-[280ms]",
          "motion-reduce:transition-none",
        )}
      />
    </svg>
  );
}

export interface ExclusiveAccordionItemProps extends Omit<ComponentProps<"details">, "title"> {
  title: ReactNode;
  defaultOpen?: boolean;
}

export function ExclusiveAccordionItem({
  title,
  children,
  defaultOpen,
  open,
  name,
  className,
  ...props
}: ExclusiveAccordionItemProps) {
  const group = useContext(GroupContext);
  const separated = group.variant === "separated";

  return (
    <details
      suppressHydrationWarning
      {...props}
      name={name ?? group.name}
      open={open ?? defaultOpen}
      className={cn(
        "group/item",
        separated
          ? "rounded-xl border border-border bg-card shadow-xs transition-[box-shadow,border-color] duration-200 ease-settle open:border-border-strong open:shadow-sm"
          : "border-t border-border",
        "details-content:grid details-content:grid-rows-[0fr] details-content:overflow-clip",
        "details-content:transition-[grid-template-rows,content-visibility,visibility] details-content:transition-discrete",
        "details-content:duration-[180ms] details-content:ease-[cubic-bezier(0.4,0,1,1)]",
        "open:details-content:grid-rows-[1fr] open:details-content:duration-300 open:details-content:ease-settle",
        "[:has(>[open])>&:not([open])]:details-content:duration-300 [:has(>[open])>&:not([open])]:details-content:ease-settle",
        // WebKit paints nothing once content-visibility turns hidden, even mid-transition, so there visibility hides the panel
        "supports-[font:-apple-system-body]:details-content:[content-visibility:visible] supports-[font:-apple-system-body]:details-content:invisible",
        "supports-[font:-apple-system-body]:open:details-content:visible",
        "motion-reduce:details-content:transition-none",
        className,
      )}
    >
      <summary
        className={cn(
          "group/trigger flex min-h-13 cursor-default list-none items-center justify-between gap-4 py-3.5 text-start",
          "text-sm leading-5 font-medium text-foreground outline-none select-none [&::-webkit-details-marker]:hidden",
          "rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring",
          separated ? "rounded-[13px] ps-4 pe-3.5" : "-mx-2 ps-2 pe-1.5",
        )}
      >
        <span className="min-w-0 wrap-break-word">{title}</span>
        <PlusMinus />
      </summary>
      <div className="min-h-0">
        <div
          className={cn(
            "pb-4 text-sm leading-6 text-muted-foreground",
            "-translate-y-1 opacity-0 transition-[opacity,translate] duration-[120ms] ease-out",
            "group-open/item:translate-y-0 group-open/item:opacity-100",
            "group-open/item:delay-[60ms] group-open/item:duration-[240ms] group-open/item:ease-settle",
            "motion-reduce:translate-y-0",
            separated ? "px-4 [text-box:trim-end_cap_alphabetic]" : "pe-8",
          )}
        >
          {children}
        </div>
      </div>
    </details>
  );
}

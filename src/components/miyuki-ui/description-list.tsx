"use client";

import { type ComponentProps, createContext, type ReactNode, useContext } from "react";
import { cn } from "@/lib/utils";

export type DescriptionListLayout = "rows" | "stacked" | "grid";
export type DescriptionListSize = "sm" | "md";

interface ListContext {
  layout: DescriptionListLayout;
  size: DescriptionListSize;
  divided: boolean;
  columns: number;
}

const Context = createContext<ListContext>({ layout: "rows", size: "md", divided: false, columns: 2 });

const trim = "[text-box:trim-both_cap_alphabetic]";

const spans: Record<number, string> = {
  1: "",
  2: "@min-[26rem]/dl:col-span-2",
  3: "@min-[26rem]/dl:col-span-2 @min-[40rem]/dl:col-span-3",
  4: "@min-[26rem]/dl:col-span-2 @min-[40rem]/dl:col-span-3 @min-[54rem]/dl:col-span-4",
};

export interface DescriptionListProps extends ComponentProps<"dl"> {
  layout?: DescriptionListLayout;
  columns?: number;
  divided?: boolean;
  size?: DescriptionListSize;
}

export function DescriptionList({
  layout = "rows",
  columns = 2,
  divided = false,
  size = "md",
  className,
  style,
  children,
  ...props
}: DescriptionListProps) {
  const cols = Math.max(1, Math.round(columns));
  const grid = layout === "grid";
  const md = size === "md";

  return (
    <Context value={{ layout, size, divided, columns: cols }}>
      <dl
        {...props}
        style={
          grid
            ? {
                gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, max(12rem, calc((100% - ${(cols - 1) * 2}rem) / ${cols} - 1px))), 1fr))`,
                ...style,
              }
            : style
        }
        className={cn(
          "@container/dl grid w-full min-w-0 text-foreground",
          md ? "[--miyuki-description-list-term:10rem]" : "[--miyuki-description-list-term:8rem]",
          grid
            ? cn("gap-x-8", md ? "gap-y-6" : "gap-y-5")
            : divided
              ? "divide-y divide-border"
              : md
                ? "gap-y-5"
                : "gap-y-4",
          className,
        )}
      >
        {children}
      </dl>
    </Context>
  );
}

export interface DescriptionItemProps extends Omit<ComponentProps<"div">, "children"> {
  term: ReactNode;
  span?: number | "full";
  children?: ReactNode;
}

export function DescriptionItem({ term, span, className, children, ...props }: DescriptionItemProps) {
  const { layout, size, divided, columns } = useContext(Context);
  const md = size === "md";
  const width = span === "full" ? "full" : Math.min(columns, Math.max(1, Math.round(span ?? 1)));

  return (
    <div
      {...props}
      className={cn(
        "min-w-0",
        layout === "rows"
          ? cn(
              "grid grid-cols-1",
              md ? "gap-y-2.5" : "gap-y-2",
              "@sm/dl:grid-cols-[var(--miyuki-description-list-term)_minmax(0,1fr)] @sm/dl:items-baseline @sm/dl:gap-x-6",
            )
          : cn("flex flex-col", md ? "gap-2.5" : "gap-2"),
        layout !== "grid" && divided && cn(md ? "py-3.5" : "py-2.5", "first:pt-0 last:pb-0"),
        layout === "grid" && divided && cn("border-t border-border", md ? "pt-3.5" : "pt-2.5"),
        layout === "grid" && (width === "full" ? "col-span-full" : spans[Math.min(4, width)]),
        className,
      )}
    >
      <dt className={cn("text-muted-foreground", md ? "text-[13px] leading-5" : "text-xs leading-4", trim)}>{term}</dt>
      <dd
        className={cn(
          "m-0 min-w-0 break-words text-foreground",
          md ? "text-sm leading-5" : "text-[13px] leading-5",
          trim,
          "has-[>.inline-flex]:[text-box:normal]",
        )}
      >
        {children}
      </dd>
    </div>
  );
}

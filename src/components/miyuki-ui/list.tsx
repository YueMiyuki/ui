"use client";

import { type CSSProperties, createContext, type ReactNode, type Ref, useContext, useId } from "react";
import {
  GridList,
  GridListHeader,
  GridListItem,
  type GridListRenderProps,
  GridListSection,
  type Key,
  type Selection,
  Text,
} from "react-aria-components";
import { Checkbox } from "@/components/miyuki-ui/checkbox";
import { cn } from "@/lib/utils";

export type ListVariant = "plain" | "inset" | "cards";
export type ListSelectionMode = "none" | "single" | "multiple";

interface ListSetup {
  variant: ListVariant;
  grid: boolean;
  check: boolean;
}

const ListContext = createContext<ListSetup>({ variant: "plain", grid: false, check: false });

const roots: Record<ListVariant, string> = {
  plain: "flex flex-col",
  inset: "flex flex-col overflow-clip rounded-xl border border-border bg-card shadow-xs",
  cards: "flex flex-col gap-2",
};

const rows: Record<ListVariant, string> = {
  plain: "border-border [[data-list-row]+&]:border-t",
  inset:
    "[[data-list-row]+&]:before:absolute [[data-list-row]+&]:before:end-0 [[data-list-row]+&]:before:start-(--miyuki-list-lead) [[data-list-row]+&]:before:top-0 [[data-list-row]+&]:before:h-px [[data-list-row]+&]:before:bg-border",
  cards: "rounded-xl border border-border bg-card shadow-xs",
};

const chosen: Record<ListVariant, string> = {
  plain: "data-[selected]:bg-brand-soft",
  inset: "data-[selected]:bg-brand-soft",
  cards: "data-[selected]:border-brand/35 data-[selected]:bg-brand-soft",
};

const gridFocus: Record<ListVariant, string> = {
  plain:
    "data-[focus-visible]:after:pointer-events-none data-[focus-visible]:after:absolute data-[focus-visible]:after:inset-0.5 data-[focus-visible]:after:rounded-[10px] data-[focus-visible]:after:ring-[3px] data-[focus-visible]:after:ring-ring data-[focus-visible]:after:ring-inset",
  inset:
    "data-[focus-visible]:after:pointer-events-none data-[focus-visible]:after:absolute data-[focus-visible]:after:inset-0.5 data-[focus-visible]:after:rounded-[10px] data-[focus-visible]:after:ring-[3px] data-[focus-visible]:after:ring-ring data-[focus-visible]:after:ring-inset",
  cards: "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
};

const linkFocus: Record<ListVariant, string> = {
  plain:
    "before:inset-0 before:rounded-[10px] focus-visible:before:inset-0.5 focus-visible:before:ring-[3px] focus-visible:before:ring-inset",
  inset:
    "before:inset-0 before:rounded-[10px] focus-visible:before:inset-0.5 focus-visible:before:ring-[3px] focus-visible:before:ring-inset",
  cards: "before:inset-0 before:rounded-xl focus-visible:before:ring-[3px]",
};

const sections: Record<ListVariant, string> = {
  plain: "flex flex-col gap-2 not-first:mt-5",
  inset: "flex flex-col border-border not-first:border-t",
  cards: "flex flex-col gap-2 not-first:mt-5",
};

const groups: Record<ListVariant, string> = {
  plain: "flex flex-col",
  inset: "flex flex-col",
  cards: "flex flex-col gap-2",
};

const headers: Record<ListVariant, string> = {
  plain: "px-4",
  inset: "px-4 pt-4 pb-1",
  cards: "px-4",
};

const header = "text-[13px] leading-[18px] font-medium text-muted-foreground [text-box:trim-both_cap_alphabetic]";

const row =
  "relative flex items-center gap-3 px-4 py-3 text-start outline-none transition-[background-color,border-color,box-shadow] duration-150 ease-settle";

export interface ListProps {
  variant?: ListVariant;
  selectionMode?: ListSelectionMode;
  selectedKeys?: "all" | Iterable<Key>;
  defaultSelectedKeys?: "all" | Iterable<Key>;
  onSelectionChange?: (keys: Selection) => void;
  disabledKeys?: Iterable<Key>;
  disallowEmptySelection?: boolean;
  onAction?: (key: Key) => void;
  renderEmptyState?: (props: GridListRenderProps) => ReactNode;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function List({
  variant = "plain",
  selectionMode = "none",
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  disabledKeys,
  disallowEmptySelection,
  onAction,
  renderEmptyState,
  className,
  children,
  ref,
  ...props
}: ListProps) {
  const grid = selectionMode !== "none" || onAction !== undefined;
  const setup = { variant, grid, check: selectionMode === "multiple" };

  if (grid)
    return (
      <ListContext value={setup}>
        <GridList
          {...props}
          ref={ref as Ref<HTMLDivElement>}
          selectionMode={selectionMode}
          selectedKeys={selectedKeys}
          defaultSelectedKeys={defaultSelectedKeys}
          onSelectionChange={onSelectionChange}
          disabledKeys={disabledKeys}
          disallowEmptySelection={disallowEmptySelection}
          onAction={onAction}
          renderEmptyState={renderEmptyState}
          className={cn(
            roots[variant],
            "outline-none data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
            className,
          )}
        >
          {children}
        </GridList>
      </ListContext>
    );

  return (
    <ListContext value={setup}>
      <ul {...props} ref={ref as Ref<HTMLUListElement>} className={cn(roots[variant], className)}>
        {children}
      </ul>
    </ListContext>
  );
}

export interface ListItemProps {
  id?: Key;
  media?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  href?: string;
  textValue?: string;
  isDisabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

function Content({
  media,
  title,
  description,
  meta,
  actions,
  grid,
}: Pick<ListItemProps, "media" | "title" | "description" | "meta" | "actions"> & { grid: boolean }) {
  const desc = "text-[13px] leading-[18px] text-pretty text-muted-foreground [text-box:trim-end_cap_alphabetic]";
  return (
    <>
      {media != null && (
        <span className="relative flex size-9 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-5">
          {media}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "overflow-x-clip text-sm leading-5 font-medium text-ellipsis whitespace-nowrap text-foreground",
            description != null ? "[text-box:trim-start_cap_alphabetic]" : "[text-box:trim-both_cap_alphabetic]",
          )}
        >
          {title}
        </span>
        {description != null &&
          (grid ? (
            <Text slot="description" className={desc}>
              {description}
            </Text>
          ) : (
            <span className={desc}>{description}</span>
          ))}
      </span>
      {meta != null && (
        <span className="shrink-0 text-[13px] leading-5 whitespace-nowrap text-muted-foreground tabular-nums">
          {meta}
        </span>
      )}
      {actions != null && <span className="relative z-10 -me-2 flex shrink-0 items-center gap-1">{actions}</span>}
    </>
  );
}

export function ListItem({
  id,
  media,
  title,
  description,
  meta,
  actions,
  href,
  textValue,
  isDisabled,
  className,
  style,
}: ListItemProps) {
  const { variant, grid, check } = useContext(ListContext);
  const lead = 16 + (check ? 30 : 0) + (media != null ? 48 : 0);
  const look = { ...style, "--miyuki-list-lead": `${lead}px` } as CSSProperties;

  if (grid)
    return (
      <GridListItem
        id={id}
        textValue={textValue ?? (typeof title === "string" ? title : undefined)}
        href={href}
        isDisabled={isDisabled}
        data-list-row=""
        style={look}
        className={cn(
          row,
          rows[variant],
          "cursor-default data-[hovered]:not-data-[selected]:bg-accent/60 data-[disabled]:opacity-50",
          chosen[variant],
          gridFocus[variant],
          className,
        )}
      >
        {({ selectionMode }) => (
          <>
            {selectionMode === "multiple" && <Checkbox slot="selection" className="shrink-0" />}
            <Content media={media} title={title} description={description} meta={meta} actions={actions} grid />
          </>
        )}
      </GridListItem>
    );

  return (
    <li
      data-list-row=""
      style={look}
      className={cn(
        row,
        rows[variant],
        href !== undefined && "has-[[data-list-link]:hover]:bg-accent/60",
        isDisabled && "opacity-50",
        className,
      )}
    >
      <Content
        media={media}
        title={
          href !== undefined && !isDisabled ? (
            <a
              href={href}
              data-list-link=""
              className={cn("outline-none before:absolute before:ring-ring before:content-['']", linkFocus[variant])}
            >
              {title}
            </a>
          ) : (
            title
          )
        }
        description={description}
        meta={meta}
        actions={actions}
        grid={false}
      />
    </li>
  );
}

export interface ListSectionProps {
  id?: Key;
  title?: ReactNode;
  "aria-label"?: string;
  className?: string;
  children?: ReactNode;
}

export function ListSection({ id, title, className, children, "aria-label": ariaLabel }: ListSectionProps) {
  const { variant, grid } = useContext(ListContext);
  const headingId = useId();

  if (grid)
    return (
      <GridListSection id={id} aria-label={ariaLabel} className={cn(sections[variant], className)}>
        {title != null && <GridListHeader className={cn(headers[variant], header)}>{title}</GridListHeader>}
        {children}
      </GridListSection>
    );

  return (
    <li className={cn(sections[variant], className)}>
      {title != null && (
        <div id={headingId} className={cn(headers[variant], header)}>
          {title}
        </div>
      )}
      <ul
        aria-labelledby={title != null && ariaLabel === undefined ? headingId : undefined}
        aria-label={ariaLabel}
        className={groups[variant]}
      >
        {children}
      </ul>
    </li>
  );
}

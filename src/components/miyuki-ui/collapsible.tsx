"use client";

import { ChevronDown } from "lucide-react";
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Button,
  type ButtonProps,
  composeRenderProps,
  Disclosure,
  DisclosurePanel,
  type DisclosurePanelProps,
  type DisclosureProps,
  DisclosureStateContext,
  Heading,
} from "react-aria-components";
import { cn } from "@/lib/utils";

export type CollapsibleVariant = "plain" | "card";

const VariantContext = createContext<CollapsibleVariant>("plain");

function useOpen() {
  return useContext(DisclosureStateContext)?.isExpanded ?? false;
}

export interface CollapsibleProps
  extends Omit<DisclosureProps, "isExpanded" | "defaultExpanded" | "onExpandedChange" | "isDisabled"> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  variant?: CollapsibleVariant;
  ref?: Ref<HTMLDivElement>;
}

export function Collapsible({
  open,
  defaultOpen,
  onOpenChange,
  disabled,
  variant = "plain",
  className,
  children,
  ...props
}: CollapsibleProps) {
  return (
    <Disclosure
      {...props}
      isExpanded={open}
      defaultExpanded={defaultOpen}
      onExpandedChange={onOpenChange}
      isDisabled={disabled}
      className={composeRenderProps(className, (cls) =>
        cn(
          "min-w-0",
          variant === "card" &&
            "rounded-xl border border-border bg-card shadow-xs transition-[box-shadow,border-color] duration-200 ease-settle data-[expanded]:border-border-strong data-[expanded]:shadow-sm",
          "data-[disabled]:opacity-50",
          cls,
        ),
      )}
    >
      {composeRenderProps(children, (content) => (
        <VariantContext value={variant}>{content}</VariantContext>
      ))}
    </Disclosure>
  );
}

export interface CollapsibleTriggerProps extends Omit<ButtonProps, "children" | "slot"> {
  children?: ReactNode;
  meta?: ReactNode;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  ref?: Ref<HTMLButtonElement>;
}

export function CollapsibleTrigger({ children, meta, headingLevel, className, ...props }: CollapsibleTriggerProps) {
  const variant = useContext(VariantContext);
  const open = useOpen();
  const card = variant === "card";

  const button = (
    <Button
      {...props}
      slot="trigger"
      className={composeRenderProps(className, (cls) =>
        cn(
          "group/trigger flex min-w-0 flex-1 cursor-default items-center gap-3 text-start",
          "text-sm font-medium text-foreground outline-none select-none",
          "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          "data-[disabled]:cursor-not-allowed",
          card ? "rounded-[13px] py-4 ps-4 pe-3.5" : "rounded-lg py-3.5 ps-2 pe-1.5",
          headingLevel == null && (card ? "w-full" : "-ms-2 -me-1.5 w-[calc(100%+0.875rem)]"),
          cls,
        ),
      )}
    >
      <span className="min-w-0 flex-1 [text-box:trim-both_cap_alphabetic]">{children}</span>
      {meta != null && (
        <span className="shrink-0 font-normal text-muted-foreground tabular-nums [text-box:trim-both_cap_alphabetic]">
          {meta}
        </span>
      )}
      <ChevronDown
        aria-hidden="true"
        strokeWidth={1.75}
        className={cn(
          "-my-1 size-4 shrink-0 text-muted-foreground",
          "transition-[rotate,color] duration-[180ms] ease-settle motion-reduce:transition-none",
          "group-data-[hovered]/trigger:text-foreground",
          open && "rotate-180 text-foreground duration-[280ms]",
        )}
      />
    </Button>
  );

  if (headingLevel == null) return button;
  return (
    <Heading level={headingLevel} className={cn("m-0 flex", !card && "-ms-2 -me-1.5")}>
      {button}
    </Heading>
  );
}

export interface CollapsibleContentProps extends Omit<DisclosurePanelProps, "className" | "children"> {
  className?: string;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function CollapsibleContent({ className, children, ref, ...props }: CollapsibleContentProps) {
  const variant = useContext(VariantContext);
  const open = useOpen();
  const panel = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(open);

  useEffect(() => {
    if (!open) {
      setSettled(false);
      return;
    }
    const el = panel.current;
    const running = el?.getAnimations?.() ?? [];
    if (running.length === 0) {
      setSettled(true);
      return;
    }
    let live = true;
    Promise.all(running.map((a) => a.finished))
      .then(() => {
        if (live) setSettled(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [open]);

  return (
    <DisclosurePanel
      {...props}
      ref={mergeRefs(panel, ref)}
      className={cn(
        "grid grid-rows-[0fr] transition-[grid-template-rows] duration-[180ms] ease-[cubic-bezier(0.4,0,1,1)]",
        open && "grid-rows-[1fr] duration-[300ms] ease-settle",
        "motion-reduce:transition-none",
      )}
    >
      <div className={cn("min-h-0", settled ? "overflow-visible" : "overflow-clip")}>
        <div
          className={cn(
            "text-sm text-muted-foreground [text-box:trim-end_cap_alphabetic]",
            "-translate-y-1 opacity-0 transition-[opacity,translate] duration-[120ms] ease-out",
            open && "translate-y-0 opacity-100 delay-[60ms] duration-[240ms] ease-settle",
            "motion-reduce:translate-y-0",
            variant === "card" ? "px-4 pb-4" : "pb-3.5",
            className,
          )}
        >
          {children}
        </div>
      </div>
    </DisclosurePanel>
  );
}

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    }
  };
}

const style = `
@property --miyuki-show-more-fade { syntax: "<length>"; inherits: false; initial-value: 0px; }
`;

export interface ShowMoreProps extends Omit<ComponentProps<"div">, "children"> {
  lines?: number;
  moreLabel?: string;
  lessLabel?: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}

interface Size {
  full: number;
  clamp: number;
}

export function ShowMore({
  lines = 3,
  moreLabel = "Show more",
  lessLabel = "Show less",
  defaultOpen = false,
  className,
  children,
  ...props
}: ShowMoreProps) {
  const id = useId();
  const body = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const frame = useRef(0);
  const [open, setOpen] = useState(defaultOpen);
  const [moving, setMoving] = useState(false);
  const [size, setSize] = useState<Size | null>(null);

  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = () => {
      const first = el.firstElementChild;
      const probe = first instanceof HTMLElement ? first : el;
      const cs = getComputedStyle(probe);
      let lh = Number.parseFloat(cs.lineHeight);
      if (!Number.isFinite(lh)) lh = Number.parseFloat(cs.fontSize) * 1.5;
      const next = { full: el.offsetHeight, clamp: Math.round(lh * lines) };
      setSize((prev) => (prev && prev.full === next.full && prev.clamp === next.clamp ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [lines]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const fits = size != null && size.full <= size.clamp + 1;

  function toggle() {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    setMoving(true);
    if (open) {
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => setOpen(false));
      });
    } else {
      setOpen(true);
    }
    timer.current = setTimeout(() => setMoving(false), 420);
  }

  let height: string | number | undefined;
  if (!fits) {
    if (open) height = moving && size ? size.full : undefined;
    else height = size ? size.clamp : `calc(${lines} * 1lh)`;
  }
  const clipped = !fits && (!open || moving);

  return (
    <div {...props} className={cn("flex min-w-0 flex-col items-start", className)}>
      <style href="miyuki-show-more" precedence="miyuki">
        {style}
      </style>
      <div
        id={id}
        style={
          {
            height,
            "--miyuki-show-more-fade": !fits && !open ? "1.75lh" : "0px",
          } as CSSProperties
        }
        className={cn(
          "w-full",
          clipped &&
            "overflow-clip [mask-image:linear-gradient(to_bottom,#000_calc(100%_-_var(--miyuki-show-more-fade)),transparent)]",
          moving &&
            (open
              ? "transition-[height,--miyuki-show-more-fade] duration-[300ms] ease-settle"
              : "transition-[height,--miyuki-show-more-fade] duration-[180ms] ease-[cubic-bezier(0.4,0,1,1)]"),
          "motion-reduce:transition-none",
        )}
      >
        <div ref={body} className={cn("flow-root", fits && "[text-box:trim-end_cap_alphabetic]")}>
          {children}
        </div>
      </div>
      {!fits && (
        <Button
          aria-expanded={open}
          aria-controls={id}
          onPress={toggle}
          className={cn(
            "group/more -ms-1.5 -me-1 -mb-2 flex cursor-default items-center gap-1 rounded-md py-2 ps-1.5 pe-1",
            "text-sm font-medium text-brand-strong outline-none select-none",
            "data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
          )}
        >
          <span className="underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-150 group-data-[hovered]/more:decoration-current/40 [text-box:trim-both_cap_alphabetic]">
            {open ? lessLabel : moreLabel}
          </span>
          <ChevronDown
            aria-hidden="true"
            strokeWidth={1.75}
            className={cn(
              "-my-1 size-4 shrink-0 transition-[rotate] duration-[180ms] ease-settle motion-reduce:transition-none",
              open && "rotate-180 duration-[280ms]",
            )}
          />
        </Button>
      )}
    </div>
  );
}

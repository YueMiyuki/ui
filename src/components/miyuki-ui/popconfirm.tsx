"use client";

import { CircleHelp, TriangleAlert } from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Popover as AriaPopover,
  Dialog,
  DialogTrigger,
  Heading,
  OverlayArrow,
  PopoverContext,
} from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { type MisclickReason, useMisclickGuard } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type PopconfirmPlacement = NonNullable<ComponentProps<typeof AriaPopover>["placement"]>;

const styles = `
@keyframes miyuki-popconfirm-in {
  from { opacity: 0; transform: translate(var(--miyuki-popconfirm-x, 0), var(--miyuki-popconfirm-y, 0)) scale(0.96); }
}
@keyframes miyuki-popconfirm-out { to { opacity: 0; transform: scale(0.98); } }
@keyframes miyuki-popconfirm-fade-in { from { opacity: 0; } }
@keyframes miyuki-popconfirm-fade-out { to { opacity: 0; } }
@keyframes miyuki-popconfirm-shrug {
  0% { translate: 0 0; }
  20% { translate: -3px 0; }
  46% { translate: 3px 0; }
  70% { translate: -1.5px 0; }
  100% { translate: 0 0; }
}
@keyframes miyuki-popconfirm-ring {
  0% { outline-color: color-mix(in oklab, var(--foreground) 55%, transparent); outline-offset: 1px; }
  45% { outline-color: color-mix(in oklab, var(--foreground) 40%, transparent); outline-offset: 2.5px; }
  100% { outline-color: color-mix(in oklab, var(--foreground) 0%, transparent); outline-offset: 3.5px; }
}
[data-miyuki-popconfirm-guard][data-misclick] {
  outline: 1px solid transparent;
  animation: miyuki-popconfirm-shrug 320ms cubic-bezier(0.3, 0.7, 0.4, 1), miyuki-popconfirm-ring 600ms ease-out forwards;
}
@media (prefers-reduced-motion: reduce) {
  [data-miyuki-popconfirm-guard][data-misclick] { animation: miyuki-popconfirm-ring 600ms ease-out forwards; }
}
`;

const said: Record<MisclickReason, string> = {
  appeared: "Not confirmed: it had only just appeared. Press again if you meant to.",
  moved: "Not confirmed: it moved under the pointer as you clicked. Press again if you meant to.",
  fast: "Not confirmed: the pointer was still moving fast. Press again if you meant to.",
};

const aligned = {
  start:
    "[--miyuki-popconfirm-ox:min(calc(var(--trigger-width)/2),100%)] [&[dir=rtl]]:[--miyuki-popconfirm-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
  end: "[--miyuki-popconfirm-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))] [&[dir=rtl]]:[--miyuki-popconfirm-ox:min(calc(var(--trigger-width)/2),100%)]",
  left: "[--miyuki-popconfirm-ox:min(calc(var(--trigger-width)/2),100%)]",
  right: "[--miyuki-popconfirm-ox:calc(100%_-_min(calc(var(--trigger-width)/2),100%))]",
};

function origin(placement: string) {
  const [at, align = ""] = placement.split(" ");
  if (
    (at === "top" || at === "bottom") &&
    (align === "start" || align === "end" || align === "left" || align === "right")
  )
    return cn(
      aligned[align],
      "origin-[var(--miyuki-popconfirm-ox)_var(--miyuki-popconfirm-oy,0px)] data-[placement=top]:[--miyuki-popconfirm-oy:100%]",
    );
  return "origin-(--trigger-anchor-point)";
}

export interface PopconfirmProps {
  children: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  tone?: "default" | "destructive";
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
  placement?: PopconfirmPlacement;
  icon?: ReactNode;
  guard?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Popconfirm({
  children,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  onConfirm,
  onCancel,
  placement = "top",
  icon,
  guard = true,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: PopconfirmProps) {
  const [own, setOwn] = useState(defaultOpen);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const done = useRef(false);
  const descriptionId = useId();
  const isOpen = open ?? own;

  const change = (next: boolean) => {
    if (!next && busy.current) return;
    if (next) done.current = false;
    else if (!done.current) onCancel?.();
    if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  };

  const wait = (on: boolean) => {
    busy.current = on;
    setPending(on);
  };

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={change}>
      {children}
      <style href="miyuki-popconfirm" precedence="miyuki">
        {styles}
      </style>
      <Bubble placement={placement} isOpen={isOpen} pending={pending} busy={busy} className={className}>
        <Dialog
          role="alertdialog"
          aria-describedby={description != null ? descriptionId : undefined}
          render={(domProps) => <section {...domProps} aria-modal="true" />}
          className="outline-none"
        >
          {({ close }) => (
            <Body
              title={title}
              description={description}
              descriptionId={descriptionId}
              confirmLabel={confirmLabel}
              cancelLabel={cancelLabel}
              tone={tone}
              icon={icon}
              guard={guard}
              pending={pending}
              onConfirm={async () => {
                const result = onConfirm?.();
                if (result != null && typeof (result as Promise<unknown>).then === "function") {
                  wait(true);
                  try {
                    await result;
                  } catch {
                    wait(false);
                    return;
                  }
                  wait(false);
                }
                done.current = true;
                close();
              }}
              onCancel={close}
            />
          )}
        </Dialog>
      </Bubble>
    </DialogTrigger>
  );
}

function Bubble({
  placement,
  isOpen,
  pending,
  busy,
  className,
  children,
}: {
  placement: PopconfirmPlacement;
  isOpen: boolean;
  pending: boolean;
  busy: RefObject<boolean>;
  className?: string;
  children: ReactNode;
}) {
  const context = useContext(PopoverContext) as { triggerRef?: RefObject<Element | null> } | null;
  const self = useRef<HTMLElement | null>(null);
  const [cramped, setCramped] = useState(false);
  const sideways = /^(left|right|start|end)/.test(placement);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const trigger = context?.triggerRef?.current?.getBoundingClientRect();
    if (!sideways || !trigger) {
      setCramped(false);
      return;
    }
    const width = self.current?.offsetWidth ?? 256;
    const room = Math.max(trigger.left, document.documentElement.clientWidth - trigger.right);
    setCramped(room < width + 18);
  }, [isOpen, sideways, context]);

  const at = cramped ? "top" : placement;

  return (
    <AriaPopover
      ref={self}
      placement={at}
      offset={10}
      isKeyboardDismissDisabled={pending}
      shouldCloseOnInteractOutside={() => !busy.current}
      className={cn(
        "w-64 max-w-[calc(100vw-24px)] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg outline-none",
        origin(at),
        "data-[placement=top]:[--miyuki-popconfirm-y:4px] data-[placement=bottom]:[--miyuki-popconfirm-y:-4px]",
        "data-[placement=left]:[--miyuki-popconfirm-x:4px] data-[placement=right]:[--miyuki-popconfirm-x:-4px]",
        "data-[entering]:animate-[miyuki-popconfirm-in_200ms_cubic-bezier(0.22,1,0.36,1)]",
        "data-[exiting]:animate-[miyuki-popconfirm-out_120ms_ease-in_forwards]",
        "motion-reduce:data-[entering]:animate-[miyuki-popconfirm-fade-in_120ms_ease-out]",
        "motion-reduce:data-[exiting]:animate-[miyuki-popconfirm-fade-out_100ms_ease-in_forwards]",
        className,
      )}
    >
      <OverlayArrow className="group/arrow data-[placement=top]:-mt-px data-[placement=bottom]:-mb-px data-[placement=left]:-ml-px data-[placement=right]:-mr-px">
        <svg
          width={16}
          height={16}
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="block group-data-[placement=bottom]/arrow:rotate-180 group-data-[placement=left]/arrow:-rotate-90 group-data-[placement=right]/arrow:rotate-90"
        >
          <path d="M0 0 6.6 6.6Q8 8 9.4 6.6L16 0" fill="var(--popover)" stroke="var(--border)" strokeWidth={1} />
        </svg>
      </OverlayArrow>
      {children}
    </AriaPopover>
  );
}

function Body({
  title,
  description,
  descriptionId,
  confirmLabel,
  cancelLabel,
  tone,
  icon,
  guard,
  pending,
  onConfirm,
  onCancel,
}: {
  title: ReactNode;
  description: ReactNode;
  descriptionId: string;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  tone: "default" | "destructive";
  icon: ReactNode;
  guard: boolean;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const destructive = tone === "destructive";
  const confirm = useRef<HTMLButtonElement | null>(null);
  const [note, setNote] = useState("");
  const count = useRef(0);
  const glyph = icon === undefined ? destructive ? <TriangleAlert /> : <CircleHelp /> : icon;

  useMisclickGuard(confirm, {
    disabled: !guard,
    onGuard(reason) {
      count.current++;
      setNote(count.current % 2 ? said[reason] : `${said[reason]}\u00a0`);
    },
  });

  useEffect(() => {
    const el = confirm.current;
    if (!el || !guard) return;
    el.setAttribute("data-miyuki-popconfirm-guard", "");
    return () => el.removeAttribute("data-miyuki-popconfirm-guard");
  }, [guard]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(""), 4000);
    return () => window.clearTimeout(t);
  }, [note]);

  return (
    <>
      <div className="flex items-start gap-2.5">
        {glyph != null && (
          <span
            aria-hidden="true"
            className={cn(
              "-mt-[3px] flex size-4 shrink-0 items-center justify-center [&>svg]:size-4",
              destructive ? "text-destructive" : "text-brand-strong",
            )}
          >
            {glyph}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Heading
            slot="title"
            className="text-sm leading-5 font-medium text-pretty text-foreground [text-box:trim-start_cap_alphabetic]"
          >
            {title}
          </Heading>
          {description != null && (
            <p id={descriptionId} className="text-[13px] leading-[18px] text-pretty text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" autoFocus={destructive} isDisabled={pending} onPress={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          ref={confirm}
          size="sm"
          variant={destructive ? "destructive" : "primary"}
          autoFocus={!destructive}
          isPending={pending}
          onPress={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {note}
      </span>
    </>
  );
}

"use client";

import { type ReactNode, type Ref, type RefObject, useCallback, useEffect, useRef } from "react";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Link as AriaLink,
  type LinkProps as AriaLinkProps,
  composeRenderProps,
} from "react-aria-components";
import { usePointerAim } from "@/components/miyuki-ui/pointer-intent";
import { cn } from "@/lib/utils";

export type LinkButtonTone = "brand" | "ink" | "muted";
export type LinkButtonSize = "sm" | "md";

interface LinkButtonOwnProps {
  tone?: LinkButtonTone;
  size?: LinkButtonSize;
  iconEnd?: ReactNode;
  onAim?: () => void;
  onAimEnd?: () => void;
  children?: ReactNode;
}

export interface LinkButtonAsLinkProps
  extends LinkButtonOwnProps,
    Omit<AriaLinkProps, "children" | keyof LinkButtonOwnProps> {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
}

export interface LinkButtonAsButtonProps
  extends LinkButtonOwnProps,
    Omit<AriaButtonProps, "children" | keyof LinkButtonOwnProps> {
  href?: undefined;
  ref?: Ref<HTMLButtonElement>;
}

export type LinkButtonProps = LinkButtonAsLinkProps | LinkButtonAsButtonProps;

const tones: Record<LinkButtonTone, string> = {
  brand: "text-brand-strong",
  ink: "text-foreground",
  muted: "text-muted-foreground data-[hovered]:text-foreground data-[focus-visible]:text-foreground",
};

const sizes: Record<LinkButtonSize, string> = {
  sm: "text-[13px] leading-[1.2] [&_svg]:size-3.5",
  md: "text-sm leading-[1.2] [&_svg]:size-4",
};

const base = cn(
  "group/link -mx-1 -my-0.5 box-decoration-clone cursor-pointer rounded-sm px-1 py-0.5 align-baseline font-medium wrap-break-word outline-none",
  "bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat bg-origin-content bg-[length:0%_1px] bg-[position:100%_calc(100%+2px)]",
  "transition-[color,background-size] duration-200 ease-settle motion-reduce:transition-colors",
  "data-[hovered]:bg-[length:100%_1px] data-[hovered]:bg-[position:0_calc(100%+2px)] data-[focus-visible]:bg-[length:100%_1px] data-[focus-visible]:bg-[position:0_calc(100%+2px)]",
  "focus-visible:ring-[3px] focus-visible:ring-ring data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-ring",
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0",
);

function useAim<T>(
  ref: RefObject<Element | null>,
  target: T,
  onAim: ((target: T) => void) | undefined,
  onAimEnd: ((target: T) => void) | undefined,
  disabled: boolean,
) {
  const off = disabled || (onAim == null && onAimEnd == null);
  const state = useRef({ engaged: false, live: false, target });
  usePointerAim(ref, {
    disabled: off,
    onAim() {
      const s = state.current;
      s.engaged = true;
      s.live = true;
      s.target = target;
      onAim?.(target);
    },
    onAimEnd() {
      const s = state.current;
      s.engaged = false;
      if (!s.live) return;
      s.live = false;
      onAimEnd?.(s.target);
    },
  });
  useEffect(() => {
    const s = state.current;
    if (Object.is(s.target, target)) return;
    const was = s.target;
    s.target = target;
    if (off || !s.engaged) return;
    if (s.live) onAimEnd?.(was);
    s.live = true;
    onAim?.(target);
  });
  useEffect(() => {
    const el = ref.current;
    const s = state.current;
    if (off || !el) {
      s.engaged = false;
      s.live = false;
      return;
    }
    const press = () => {
      s.live = false;
    };
    const key = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.key === "Enter" || event.key === " ")) press();
    };
    el.addEventListener("click", press, true);
    el.addEventListener("keydown", key, true);
    return () => {
      el.removeEventListener("click", press, true);
      el.removeEventListener("keydown", key, true);
    };
  }, [ref, off]);
}

function useOwnRef<T extends Element>(ref: Ref<T> | undefined) {
  const own = useRef<T | null>(null);
  const set = useCallback(
    (node: T | null) => {
      own.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  return [own, set] as const;
}

function Content({ iconEnd, children }: Pick<LinkButtonOwnProps, "iconEnd" | "children">) {
  return (
    <>
      {children}
      {iconEnd != null ? (
        <span className="ms-1 inline-flex align-[-0.2em] transition-transform duration-200 ease-settle group-data-[hovered]/link:translate-x-0.5 motion-reduce:transition-none">
          {iconEnd}
        </span>
      ) : null}
    </>
  );
}

function AsLink({
  tone = "brand",
  size = "md",
  iconEnd,
  onAim,
  onAimEnd,
  children,
  className,
  ref,
  ...props
}: LinkButtonAsLinkProps) {
  const [own, setRef] = useOwnRef(ref);
  useAim(own, undefined, onAim, onAimEnd, props.isDisabled === true);
  return (
    <AriaLink
      {...props}
      ref={setRef}
      className={composeRenderProps(className, (cls) => cn(base, tones[tone], sizes[size], cls))}
    >
      <Content iconEnd={iconEnd}>{children}</Content>
    </AriaLink>
  );
}

function AsButton({
  tone = "brand",
  size = "md",
  iconEnd,
  onAim,
  onAimEnd,
  children,
  className,
  ref,
  ...props
}: LinkButtonAsButtonProps) {
  const [own, setRef] = useOwnRef(ref);
  useAim(own, undefined, onAim, onAimEnd, props.isDisabled === true);
  return (
    <AriaButton
      {...props}
      ref={setRef}
      className={composeRenderProps(className, (cls) => cn(base, tones[tone], sizes[size], cls))}
    >
      <Content iconEnd={iconEnd}>{children}</Content>
    </AriaButton>
  );
}

export function LinkButton(props: LinkButtonProps) {
  return props.href != null ? <AsLink {...props} /> : <AsButton {...props} />;
}

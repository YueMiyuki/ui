"use client";

import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  type RootMenuTriggerState,
  RootMenuTriggerStateContext,
  useLocale,
} from "react-aria-components";
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  type DropdownMenuProps,
  DropdownSubmenu,
} from "@/components/miyuki-ui/dropdown";
import { cn } from "@/lib/utils";

export {
  DropdownItem as MenubarItem,
  type DropdownItemProps as MenubarItemProps,
  DropdownSection as MenubarSection,
  type DropdownSectionProps as MenubarSectionProps,
  DropdownSeparator as MenubarSeparator,
} from "@/components/miyuki-ui/dropdown";

type Strategy = "first" | "last" | null;
type TriggerKeyEvent = Parameters<NonNullable<AriaButtonProps["onKeyDown"]>>[0];

interface Entry {
  state: RootMenuTriggerState | null;
  trigger: RefObject<HTMLButtonElement | null>;
  menu: RefObject<HTMLDivElement | null>;
  disabled: boolean;
}

interface BarValue {
  active: number;
  setActive: (index: number) => void;
  entries: RefObject<Map<number, Entry>>;
  changed: (index: number, open: boolean) => void;
  hover: (index: number) => void;
  barKey: (event: TriggerKeyEvent, index: number) => void;
}

const BarContext = createContext<BarValue | null>(null);
const IndexContext = createContext(0);

export interface MenubarProps extends Omit<ComponentProps<"div">, "role"> {
  children?: ReactNode;
}

export function Menubar({ className, children, ...props }: MenubarProps) {
  const { direction } = useLocale();
  const rtl = useRef(direction === "rtl");
  const entries = useRef(new Map<number, Entry>());
  const openIndex = useRef<number | null>(null);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    rtl.current = direction === "rtl";
  }, [direction]);

  const step = useCallback((from: number, delta: number) => {
    const keys = [...entries.current.keys()].sort((a, b) => a - b);
    const enabled = keys.filter((key) => !entries.current.get(key)?.disabled);
    if (enabled.length === 0) return null;
    if (delta === Number.POSITIVE_INFINITY) return enabled[enabled.length - 1];
    if (delta === Number.NEGATIVE_INFINITY) return enabled[0];
    let at = keys.indexOf(from);
    for (let n = 0; n < keys.length; n++) {
      at = (at + delta + keys.length) % keys.length;
      if (!entries.current.get(keys[at])?.disabled) return keys[at];
    }
    return null;
  }, []);

  const open = useCallback((index: number, strategy: Strategy) => {
    const entry = entries.current.get(index);
    if (!entry?.state || entry.disabled) return;
    const current = openIndex.current;
    entry.trigger.current?.focus({ preventScroll: true });
    if (current != null && current !== index) entries.current.get(current)?.state?.close();
    entry.state.open(strategy);
    setActive(index);
  }, []);

  useEffect(() => {
    if (entries.current.get(active)?.disabled) {
      const next = step(active, 1);
      if (next != null) setActive(next);
    }
  }, [active, step]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = openIndex.current;
      const target = event.target as Element | null;
      if (at == null || !target?.closest?.("[role=menu]")) return;
      if (event.key === "Tab") {
        entries.current.get(at)?.state?.close();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const forward = rtl.current ? "ArrowLeft" : "ArrowRight";
      const back = rtl.current ? "ArrowRight" : "ArrowLeft";
      if (event.key !== forward && event.key !== back) return;
      const inRoot = entries.current.get(at)?.menu.current?.contains(target) ?? false;
      if (event.key === forward && target.closest("[role^=menuitem]")?.hasAttribute("aria-haspopup")) return;
      if (event.key === back && !inRoot) return;
      const to = step(at, event.key === forward ? 1 : -1);
      if (to == null || to === at) return;
      event.preventDefault();
      event.stopPropagation();
      open(to, "first");
    };
    const onDown = (event: PointerEvent) => {
      const at = openIndex.current;
      const target = event.target as Element | null;
      if (at == null || !target?.closest) return;
      if (target.closest("[role=menu], [data-trigger]")) return;
      for (const entry of entries.current.values()) if (entry.trigger.current?.contains(target)) return;
      entries.current.get(at)?.state?.close();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, step]);

  const value = useMemo<BarValue>(
    () => ({
      active,
      setActive,
      entries,
      changed(index, isOpen) {
        if (isOpen) {
          openIndex.current = index;
          setActive(index);
        } else if (openIndex.current === index) openIndex.current = null;
      },
      hover(index) {
        const current = openIndex.current;
        if (current != null && current !== index) open(index, null);
      },
      barKey(event, index) {
        const forward = rtl.current ? "ArrowLeft" : "ArrowRight";
        const back = rtl.current ? "ArrowRight" : "ArrowLeft";
        const delta =
          event.key === forward
            ? 1
            : event.key === back
              ? -1
              : event.key === "Home"
                ? Number.NEGATIVE_INFINITY
                : event.key === "End"
                  ? Number.POSITIVE_INFINITY
                  : 0;
        if (delta === 0) {
          event.continuePropagation();
          return;
        }
        event.preventDefault();
        const to = step(index, delta);
        if (to != null) entries.current.get(to)?.trigger.current?.focus();
      },
    }),
    [active, open, step],
  );

  return (
    <div
      role="menubar"
      aria-orientation="horizontal"
      {...props}
      className={cn(
        "flex w-fit max-w-full items-center gap-0.5 rounded-xl border border-border bg-card p-1 text-foreground shadow-xs",
        className,
      )}
    >
      <BarContext value={value}>
        {Children.toArray(children).map((child, index) => (
          <IndexContext key={isValidElement(child) && child.key != null ? child.key : index} value={index}>
            {child}
          </IndexContext>
        ))}
      </BarContext>
    </div>
  );
}

export interface MenubarMenuProps<T extends object>
  extends Omit<DropdownMenuProps<T>, "children" | "className" | "isNonModal" | "placement" | "ref"> {
  label: ReactNode;
  children?: ReactNode;
  isDisabled?: boolean;
  className?: string;
}

export function MenubarMenu<T extends object>({
  label,
  children,
  isDisabled = false,
  className,
  offset = 9,
  ...props
}: MenubarMenuProps<T>) {
  const bar = useContext(BarContext);
  const index = useContext(IndexContext);
  const menu = useRef<HTMLDivElement>(null);
  return (
    <Dropdown onOpenChange={(isOpen) => bar?.changed(index, isOpen)}>
      <MenubarTrigger index={index} menu={menu} isDisabled={isDisabled} className={className}>
        {label}
      </MenubarTrigger>
      <DropdownMenu {...props} ref={menu} offset={offset} placement="bottom start" isNonModal>
        {children}
      </DropdownMenu>
    </Dropdown>
  );
}

function MenubarTrigger({
  index,
  menu,
  isDisabled,
  className,
  children,
}: {
  index: number;
  menu: RefObject<HTMLDivElement | null>;
  isDisabled: boolean;
  className?: string;
  children: ReactNode;
}) {
  const bar = useContext(BarContext);
  const state = useContext(RootMenuTriggerStateContext);
  const trigger = useRef<HTMLButtonElement>(null);
  const isOpen = state?.isOpen ?? false;
  const entries = bar?.entries;

  useLayoutEffect(() => {
    entries?.current.set(index, { state, trigger, menu, disabled: isDisabled });
  });

  useEffect(() => {
    if (!entries) return;
    const map = entries.current;
    return () => {
      map.delete(index);
    };
  }, [entries, index]);

  return (
    <AriaButton
      ref={trigger}
      isDisabled={isDisabled}
      excludeFromTabOrder={bar != null && bar.active !== index}
      onFocus={() => bar?.setActive(index)}
      onHoverStart={() => bar?.hover(index)}
      onPressStart={(event) => {
        if (isOpen && (event.pointerType === "mouse" || event.pointerType === "pen")) state?.close();
      }}
      onKeyDown={(event) => (bar ? bar.barKey(event, index) : event.continuePropagation())}
      render={(domProps) => <button {...domProps} role="menuitem" data-open={isOpen || undefined} />}
      className={({ isFocusVisible }) =>
        cn(
          "inline-flex h-8 shrink-0 cursor-default items-center rounded-md px-3 text-sm font-medium whitespace-nowrap text-foreground outline-none select-none",
          "transition-[background-color,box-shadow,opacity] duration-150 ease-settle",
          "data-[hovered]:bg-accent data-[open]:bg-accent",
          "data-[disabled]:opacity-50",
          isFocusVisible && !isOpen && "ring-[3px] ring-ring",
          className,
        )
      }
    >
      {children}
    </AriaButton>
  );
}

export interface MenubarSubmenuProps {
  label: ReactNode;
  icon?: ReactNode;
  textValue?: string;
  isDisabled?: boolean;
  delay?: number;
  children?: ReactNode;
}

export function MenubarSubmenu({ label, icon, textValue, isDisabled, delay, children }: MenubarSubmenuProps) {
  return (
    <DropdownSubmenu delay={delay}>
      <DropdownItem icon={icon} textValue={textValue} isDisabled={isDisabled}>
        {label}
      </DropdownItem>
      <DropdownMenu isNonModal>{children}</DropdownMenu>
    </DropdownSubmenu>
  );
}

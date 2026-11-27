"use client";

import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type Ref,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { type MisclickReason, useMisclickGuard } from "@/components/miyuki-ui/pointer-intent";

export interface ClickGuardProps {
  children: ReactElement;
  settle?: number;
  maxSpeed?: number;
  onGuard?: (reason: MisclickReason) => void;
  disabled?: boolean;
  message?: string | ((reason: MisclickReason) => string);
}

const styles = `
@keyframes miyuki-click-guard-shrug {
  0% { translate: 0 0; }
  20% { translate: -3px 0; }
  46% { translate: 3px 0; }
  70% { translate: -1.5px 0; }
  100% { translate: 0 0; }
}
@keyframes miyuki-click-guard-ring {
  0% { outline-color: color-mix(in oklab, var(--foreground) 55%, transparent); outline-offset: 1px; }
  45% { outline-color: color-mix(in oklab, var(--foreground) 40%, transparent); outline-offset: 2.5px; }
  100% { outline-color: color-mix(in oklab, var(--foreground) 0%, transparent); outline-offset: 3.5px; }
}
[data-miyuki-click-guard][data-misclick] {
  outline: 1px solid transparent;
  animation: miyuki-click-guard-shrug 320ms cubic-bezier(0.3, 0.7, 0.4, 1), miyuki-click-guard-ring 600ms ease-out forwards;
}
@media (prefers-reduced-motion: reduce) {
  [data-miyuki-click-guard][data-misclick] { animation: miyuki-click-guard-ring 600ms ease-out forwards; }
}
`;

const said: Record<MisclickReason, string> = {
  appeared: "Not pressed: it had only just appeared. Press again if you meant to.",
  moved: "Not pressed: it moved under the pointer as you clicked. Press again if you meant to.",
  fast: "Not pressed: the pointer was still moving fast. Press again if you meant to.",
};

const noop = () => () => {};

export function ClickGuard({ children, settle, maxSpeed, onGuard, disabled = false, message }: ClickGuardProps) {
  const [el, setEl] = useState<Element | null>(null);
  const [note, setNote] = useState("");
  const count = useRef(0);
  const client = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const target = useMemo(() => ({ current: el }), [el]);
  const childRef = isValidElement(children) ? (children.props as { ref?: Ref<Element> }).ref : undefined;

  const setRef = useCallback(
    (node: Element | null) => {
      setEl(node);
      if (typeof childRef === "function") childRef(node);
      else if (childRef) childRef.current = node;
    },
    [childRef],
  );

  useMisclickGuard(target, {
    settle,
    maxSpeed,
    disabled,
    onGuard(reason) {
      count.current++;
      const text = typeof message === "function" ? message(reason) : (message ?? said[reason]);
      setNote(count.current % 2 ? text : `${text}\u00a0`);
      onGuard?.(reason);
    },
  });

  useEffect(() => {
    if (!el || disabled) return;
    el.setAttribute("data-miyuki-click-guard", "");
    return () => el.removeAttribute("data-miyuki-click-guard");
  }, [el, disabled]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(""), 4000);
    return () => window.clearTimeout(t);
  }, [note]);

  if (!isValidElement(children)) return children;

  return (
    <>
      <style href="miyuki-click-guard" precedence="miyuki">
        {styles}
      </style>
      {cloneElement(children as ReactElement<{ ref?: Ref<Element> }>, { ref: setRef })}
      {client &&
        createPortal(
          <span role="status" aria-live="polite" className="sr-only">
            {note}
          </span>,
          document.body,
        )}
    </>
  );
}

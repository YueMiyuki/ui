"use client";

import { CircleAlert } from "lucide-react";
import {
  type ComponentProps,
  cloneElement,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CheckboxGroupContext,
  ComboBoxContext,
  InputContext,
  NumberFieldContext,
  Provider,
  RadioGroupContext,
  SelectContext,
  SliderContext,
  SwitchFieldContext,
  TextAreaContext,
  TextFieldContext,
  ToggleButtonGroupContext,
} from "react-aria-components";
import { cn } from "@/lib/utils";

export type FieldOrientation = "vertical" | "horizontal";

type Part = "description" | "error" | "required";

interface FieldContextValue {
  kind: "field" | "fieldset";
  orientation: FieldOrientation;
  invalid: boolean;
  disabled: boolean;
  ids: { label: string; description: string; error: string; control: string };
  parts: Record<Part, boolean>;
  setPart: (part: Part, on: boolean) => void;
  setControlId: (id: string | null) => void;
}

const FieldContext = createContext<FieldContextValue | null>(null);

const wide = {
  label: "@min-[480px]/field:col-start-1 @min-[480px]/field:row-start-2",
  description: "@min-[480px]/field:col-start-1 @min-[480px]/field:row-start-3 @min-[480px]/field:mt-0.5",
  error: "@min-[480px]/field:col-start-1 @min-[480px]/field:row-start-4 @min-[480px]/field:mt-1.5",
  control:
    "@min-[480px]/field:col-start-2 @min-[480px]/field:row-[1/-1] @min-[480px]/field:self-center @min-[480px]/field:justify-self-end",
};

function join(...ids: unknown[]) {
  const list = ids.filter((id): id is string => typeof id === "string" && id !== "");
  return list.length ? [...new Set(list.join(" ").split(/\s+/))].join(" ") : undefined;
}

function useFieldState(
  kind: FieldContextValue["kind"],
  orientation: FieldOrientation,
  invalid: boolean,
  disabled: boolean,
) {
  const base = useId();
  const [parts, setParts] = useState<Record<Part, boolean>>({ description: false, error: false, required: false });
  const [controlId, setControlId] = useState<string | null>(null);
  const setPart = useCallback(
    (part: Part, on: boolean) => setParts((prev) => (prev[part] === on ? prev : { ...prev, [part]: on })),
    [],
  );
  return useMemo<FieldContextValue>(
    () => ({
      kind,
      orientation,
      invalid,
      disabled,
      ids: {
        label: `${base}-label`,
        description: `${base}-description`,
        error: `${base}-error`,
        control: controlId ?? `${base}-control`,
      },
      parts,
      setPart,
      setControlId,
    }),
    [kind, orientation, invalid, disabled, base, controlId, parts, setPart],
  );
}

function usePart(ctx: FieldContextValue | null, part: Part, on: boolean) {
  const setPart = ctx?.setPart;
  useLayoutEffect(() => {
    if (!setPart) return;
    setPart(part, on);
    return () => setPart(part, false);
  }, [setPart, part, on]);
}

export interface FieldProps extends ComponentProps<"div"> {
  orientation?: FieldOrientation;
  invalid?: boolean;
  disabled?: boolean;
}

export function Field({
  orientation = "vertical",
  invalid = false,
  disabled = false,
  className,
  children,
  ...props
}: FieldProps) {
  const parent = useContext(FieldContext);
  const off = disabled || Boolean(parent?.disabled);
  const ctx = useFieldState("field", orientation, invalid, off);
  const horizontal = orientation === "horizontal";

  return (
    <div
      {...props}
      data-slot="field"
      data-orientation={orientation}
      data-invalid={invalid || undefined}
      data-disabled={off || undefined}
      className={cn("relative min-w-0", horizontal ? "@container/field w-full" : "flex flex-col gap-1.5", className)}
    >
      <FieldContext value={ctx}>
        {horizontal ? (
          <div
            className={cn(
              "relative flex flex-col gap-1.5",
              "@min-[480px]/field:grid @min-[480px]/field:grid-cols-[minmax(0,1fr)_auto] @min-[480px]/field:grid-rows-[1fr_auto_auto_auto_1fr]",
              "@min-[480px]/field:gap-x-6 @min-[480px]/field:gap-y-0",
            )}
          >
            {children}
          </div>
        ) : (
          children
        )}
      </FieldContext>
    </div>
  );
}

export interface FieldLabelProps extends ComponentProps<"label"> {
  required?: boolean;
  optional?: boolean | ReactNode;
}

export function FieldLabel({ required = false, optional, className, children, ...props }: FieldLabelProps) {
  const ctx = useContext(FieldContext);
  const field = ctx?.kind === "field" ? ctx : null;
  usePart(field, "required", required);

  return (
    <label
      id={field?.ids.label}
      htmlFor={field?.ids.control}
      {...props}
      data-slot="field-label"
      className={cn(
        "w-fit text-sm font-medium text-foreground",
        ctx?.disabled && "opacity-50",
        field?.orientation === "horizontal" && wide.label,
        className,
      )}
    >
      {children}
      {required && (
        <span aria-hidden="true" className="ms-0.5 text-destructive">
          *
        </span>
      )}
      {optional != null && optional !== false && (
        <>
          {" "}
          <span className="ms-0.5 font-normal text-muted-foreground">{optional === true ? "Optional" : optional}</span>
        </>
      )}
    </label>
  );
}

export interface FieldControlProps {
  children: ReactElement;
  className?: string;
}

export function FieldControl({ children, className }: FieldControlProps) {
  const ctx = useContext(FieldContext);
  const field = ctx?.kind === "field" ? ctx : null;
  const ref = useRef<HTMLDivElement>(null);
  const own = isValidElement<Record<string, unknown>>(children) ? children.props : {};
  const ownId = typeof own.id === "string" ? own.id : null;
  const setControlId = field?.setControlId;
  const labelId = field?.ids.label;

  useLayoutEffect(() => {
    setControlId?.(ownId);
  }, [setControlId, ownId]);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !labelId || !document.getElementById(labelId)) return;
    // React Aria labels a slider thumb by its group, and browsers name that group from its content when it is itself labelled by reference.
    for (const input of root.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      const ids = (input.getAttribute("aria-labelledby") ?? "").split(/\s+/).filter(Boolean);
      const next = join(
        ...ids.map((id) => {
          const target = document.getElementById(id);
          return target && target !== input && target.contains(input) ? labelId : id;
        }),
      );
      if (next && next !== ids.join(" ")) input.setAttribute("aria-labelledby", next);
    }
  });

  if (!field || !isValidElement<Record<string, unknown>>(children)) {
    return (
      <div ref={ref} data-slot="field-control" className={cn("min-w-0", className)}>
        {children}
      </div>
    );
  }

  const host = typeof children.type === "string";
  const control = cloneElement(children, {
    id: ownId ?? field.ids.control,
    "aria-labelledby": join(field.ids.label, own["aria-labelledby"]),
    "aria-describedby": join(
      field.parts.description && field.ids.description,
      field.parts.error && field.ids.error,
      own["aria-describedby"],
    ),
    "aria-invalid": field.invalid || own["aria-invalid"] || undefined,
    "aria-required": field.parts.required || own["aria-required"] || undefined,
    ...(host && field.disabled ? { disabled: true } : null),
  });

  const state = {
    ...(field.invalid ? { isInvalid: true } : null),
    ...(field.disabled ? { isDisabled: true } : null),
  };
  const dom = field.disabled ? { disabled: true } : {};
  const off = field.disabled ? { isDisabled: true } : {};

  return (
    <div
      ref={ref}
      data-slot="field-control"
      className={cn("min-w-0", field.orientation === "horizontal" && wide.control, className)}
    >
      {host || (!field.invalid && !field.disabled) ? (
        control
      ) : (
        <Provider
          values={[
            [InputContext, dom],
            [TextAreaContext, dom],
            [SelectContext, state],
            [ComboBoxContext, state],
            [NumberFieldContext, state],
            [TextFieldContext, state],
            [RadioGroupContext, state],
            [CheckboxGroupContext, state],
            [SwitchFieldContext, state],
            [SliderContext, off],
            [ToggleButtonGroupContext, off],
          ]}
        >
          {control}
        </Provider>
      )}
    </div>
  );
}

export function FieldDescription({ className, ...props }: ComponentProps<"p">) {
  const ctx = useContext(FieldContext);
  const hidden = ctx?.kind === "field" && ctx.invalid && ctx.parts.error;
  usePart(ctx, "description", !hidden);
  if (hidden) return null;
  return (
    <p
      id={ctx?.ids.description}
      {...props}
      data-slot="field-description"
      className={cn(
        "text-[13px] leading-5 text-muted-foreground",
        ctx?.disabled && "opacity-50",
        ctx?.kind === "field" && ctx.orientation === "horizontal" && wide.description,
        className,
      )}
    />
  );
}

export interface FieldErrorProps extends Omit<ComponentProps<"div">, "children"> {
  children?: ReactNode;
}

export function FieldError({ className, children, ...props }: FieldErrorProps) {
  const ctx = useContext(FieldContext);
  const show = children != null && children !== false && children !== "" && (ctx == null || ctx.invalid);
  usePart(ctx, "error", show);

  return (
    <div
      aria-live="polite"
      {...props}
      data-slot="field-error"
      className={cn(
        "empty:absolute",
        ctx?.kind === "field" && ctx.orientation === "horizontal" && wide.error,
        className,
      )}
    >
      {show && (
        <p id={ctx?.ids.error} className="flex items-start gap-1.5 text-[13px] leading-5 text-destructive">
          <CircleAlert aria-hidden="true" className="mt-[3px] size-3.5 shrink-0" />
          <span>{children}</span>
        </p>
      )}
    </div>
  );
}

export interface FieldsetProps extends ComponentProps<"fieldset"> {
  invalid?: boolean;
}

export function Fieldset({ invalid = false, disabled = false, className, children, ...props }: FieldsetProps) {
  const parent = useContext(FieldContext);
  const off = disabled || Boolean(parent?.disabled);
  const ctx = useFieldState("fieldset", "vertical", invalid, off);

  return (
    <fieldset
      aria-describedby={join(ctx.parts.description && ctx.ids.description, ctx.parts.error && ctx.ids.error)}
      {...props}
      disabled={off}
      data-slot="fieldset"
      data-invalid={invalid || undefined}
      data-disabled={off || undefined}
      className={cn("relative m-0 flex min-w-0 flex-col gap-4 border-0 p-0", className)}
    >
      <FieldContext value={ctx}>{children}</FieldContext>
    </fieldset>
  );
}

export function FieldLegend({ className, ...props }: ComponentProps<"legend">) {
  const ctx = useContext(FieldContext);
  return (
    <legend
      {...props}
      data-slot="field-legend"
      className={cn(
        "mb-4 p-0 text-base leading-6 font-medium text-foreground",
        "has-[+[data-slot=field-description]]:mb-1",
        ctx?.disabled && "opacity-50",
        className,
      )}
    />
  );
}

export function FieldGroup({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} data-slot="field-group" className={cn("flex min-w-0 flex-col gap-6", className)} />;
}

export function FieldSeparator({ className, ...props }: ComponentProps<"hr">) {
  return (
    <hr {...props} data-slot="field-separator" className={cn("m-0 h-px shrink-0 border-0 bg-border", className)} />
  );
}

"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/miyuki-ui/field";
import { Input } from "@/components/miyuki-ui/input";
import { Select, SelectItem } from "@/components/miyuki-ui/select";

const routes = [
  { id: "toya", name: "Lake Tōya shore, 6 km" },
  { id: "niseko", name: "Niseko lower forest, 8 km" },
  { id: "hakuba", name: "Hakuba Tsugaike marsh, 11 km" },
];

type Key = "name" | "email" | "route";

interface Values {
  name: string;
  email: string;
  phone: string;
  route: string | null;
}

function validate(values: Values): Record<Key, string | null> {
  const email = values.email.trim();
  return {
    name: values.name.trim() ? null : "Enter the name of the person leading the group.",
    email: !email
      ? "Enter an email address for the meeting point."
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? null
        : "Enter a full email address, like kenji@northline.example.",
    route: values.route ? null : "Choose a route for the walk.",
  };
}

export default function FieldValidationDemo() {
  const [values, setValues] = useState<Values>({
    name: "Kenji Mori",
    email: "k.mori@northline",
    phone: "",
    route: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const errors = validate(values);
  const keys: Key[] = ["name", "email", "route"];
  const first = keys.find((key) => errors[key]);

  useEffect(() => {
    if (attempt === 0) return;
    const frame = requestAnimationFrame(() => {
      const invalid = form.current?.querySelector<HTMLElement>("[data-invalid] input, [data-invalid] button");
      invalid?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [attempt]);

  function update(patch: Partial<Values>) {
    setValues((prev) => ({ ...prev, ...patch }));
    setSent(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (first) {
      setAttempt((n) => n + 1);
      return;
    }
    setSent(true);
  }

  const shown = (key: Key) => (attempt > 0 ? errors[key] : null);

  return (
    <form ref={form} noValidate className="w-full max-w-md" onSubmit={submit}>
      <FieldGroup>
        <Field invalid={shown("name") != null}>
          <FieldLabel required>Group leader</FieldLabel>
          <FieldControl>
            <Input value={values.name} onChange={(e) => update({ name: e.target.value })} autoComplete="name" />
          </FieldControl>
          <FieldError>{shown("name")}</FieldError>
        </Field>
        <Field invalid={shown("email") != null}>
          <FieldLabel required>Email</FieldLabel>
          <FieldControl>
            <Input
              type="email"
              value={values.email}
              onChange={(e) => update({ email: e.target.value })}
              autoComplete="email"
            />
          </FieldControl>
          <FieldDescription>We send the meeting point and the guide's number here.</FieldDescription>
          <FieldError>{shown("email")}</FieldError>
        </Field>
        <Field>
          <FieldLabel optional>Phone</FieldLabel>
          <FieldControl>
            <Input type="tel" value={values.phone} onChange={(e) => update({ phone: e.target.value })} />
          </FieldControl>
          <FieldDescription>Only used if the weather changes on the day.</FieldDescription>
        </Field>
        <Field invalid={shown("route") != null}>
          <FieldLabel required>Route</FieldLabel>
          <FieldControl>
            <Select
              placeholder="Choose a route"
              items={routes}
              value={values.route}
              onChange={(key) => update({ route: key == null ? null : String(key) })}
            >
              {(route) => <SelectItem id={route.id}>{route.name}</SelectItem>}
            </Select>
          </FieldControl>
          <FieldError>{shown("route")}</FieldError>
        </Field>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit">Request a guide</Button>
          <p role="status" className="text-[13px] leading-5 text-muted-foreground">
            {sent ? "Request sent. Aiko Tanaka will reply within a day." : ""}
          </p>
        </div>
      </FieldGroup>
    </form>
  );
}

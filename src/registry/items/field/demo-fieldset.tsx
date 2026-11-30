"use client";

import { useState } from "react";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  Fieldset,
} from "@/components/miyuki-ui/field";
import { Segment, SegmentedControl } from "@/components/miyuki-ui/segmented-control";
import { Switch } from "@/components/miyuki-ui/switch";

export default function FieldFieldsetDemo() {
  const [routes, setRoutes] = useState(true);
  const [trains, setTrains] = useState(false);
  const [bulletin, setBulletin] = useState("change");
  const none = !routes && !trains && bulletin === "off";

  return (
    <form className="w-full max-w-lg" onSubmit={(event) => event.preventDefault()}>
      <Fieldset invalid={none}>
        <FieldLegend>Trip alerts</FieldLegend>
        <FieldDescription>How we reach you when something changes on a trip you have booked.</FieldDescription>
        <FieldGroup className="gap-4">
          <FieldSeparator />
          <Field orientation="horizontal">
            <FieldLabel>Route changes</FieldLabel>
            <FieldDescription>When a trail closes or a hut fills up.</FieldDescription>
            <FieldControl>
              <Switch isSelected={routes} onChange={setRoutes} />
            </FieldControl>
          </Field>
          <FieldSeparator />
          <Field orientation="horizontal">
            <FieldLabel>Train delays</FieldLabel>
            <FieldDescription>Delays of ten minutes or more on the day you travel.</FieldDescription>
            <FieldControl>
              <Switch isSelected={trains} onChange={setTrains} />
            </FieldControl>
          </Field>
          <FieldSeparator />
          <Field orientation="horizontal" disabled>
            <FieldLabel>Text messages</FieldLabel>
            <FieldDescription>Add a phone number under Account to turn these on.</FieldDescription>
            <FieldControl>
              <Switch />
            </FieldControl>
          </Field>
          <FieldSeparator />
          <Field orientation="horizontal">
            <FieldLabel>Avalanche bulletin</FieldLabel>
            <FieldDescription>From the Niseko avalanche centre.</FieldDescription>
            <FieldControl>
              <SegmentedControl
                size="sm"
                selectedKeys={[bulletin]}
                onSelectionChange={(keys) => {
                  const [key] = keys;
                  if (key != null) setBulletin(String(key));
                }}
              >
                <Segment id="daily">Daily</Segment>
                <Segment id="change">On change</Segment>
                <Segment id="off">Off</Segment>
              </SegmentedControl>
            </FieldControl>
          </Field>
          <FieldSeparator />
        </FieldGroup>
        <FieldError>Turn on at least one alert, or we cannot tell you when a trip changes.</FieldError>
      </Fieldset>
    </form>
  );
}

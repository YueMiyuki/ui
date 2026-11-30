"use client";

import { Button } from "@/components/miyuki-ui/button";
import { Popconfirm } from "@/components/miyuki-ui/popconfirm";

const placements = [
  {
    placement: "top",
    label: "Top",
    title: "Send the reminders now?",
    confirm: "Send",
    text: "Opens above the button, and below when there is no room.",
    cell: "col-start-2 row-start-1",
  },
  {
    placement: "left",
    label: "Left",
    title: "Archive this trip?",
    confirm: "Archive",
    text: "Opens to the left, or to the right or above when there is no room.",
    cell: "col-start-1 row-start-2",
  },
  {
    placement: "right",
    label: "Right",
    title: "Share the route?",
    confirm: "Share",
    text: "Opens to the right, or to the left or above when there is no room.",
    cell: "col-start-3 row-start-2",
  },
  {
    placement: "bottom",
    label: "Bottom",
    title: "Publish the timetable?",
    confirm: "Publish",
    text: "Opens below the button, and above when there is no room.",
    cell: "col-start-2 row-start-3",
  },
] as const;

export default function PopconfirmPlacementDemo() {
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-2">
      {placements.map(({ placement, label, title, text, confirm, cell }) => (
        <div key={placement} className={cell}>
          <Popconfirm placement={placement} title={title} description={text} confirmLabel={confirm}>
            <Button variant="secondary" className="w-24">
              {label}
            </Button>
          </Popconfirm>
        </div>
      ))}
    </div>
  );
}

"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/miyuki-ui/collapsible";

const notes = [
  {
    title: "Arriving",
    meta: "Check-in from 15:00",
    text: "The shuttle leaves the Nozawa bus terminal every 30 minutes until 19:00. After that, call the front desk and someone will walk down to meet you with a lantern.",
  },
  {
    title: "Baths",
    meta: "Open until 01:00",
    text: "The indoor baths switch between men and women at 21:00. The outdoor bath is shared and closes when the snow is heavy. Towels and yukata are in your room.",
  },
];

export default function CollapsibleCardDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      {notes.map((note, i) => (
        <Collapsible key={note.title} variant="card" defaultOpen={i === 0}>
          <CollapsibleTrigger meta={note.meta} headingLevel={3}>
            {note.title}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="leading-6">{note.text}</p>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}

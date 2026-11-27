"use client";

import { ReadingRuler } from "@/components/miyuki-ui/reading-ruler";

const entries = [
  "Left the inn at half past six with the thermometer at minus eleven. The lake never freezes, so a low mist stands on the water until the sun clears the ridge behind Usu.",
  "Counted 212 whooper swans in the reed beds between the pier and the shrine, two juveniles still grey at the neck. A white-tailed eagle crossed twice, low, and every head turned.",
  "Snow from the west at noon, small and dry, the kind that squeaks under a boot. Walked back along the shore road with the hand warmers spent and ice inside the bus window.",
];

export default function ReadingRulerDemo() {
  return (
    <article className="w-full max-w-[31rem]">
      <header className="mb-5">
        <h3 className="font-semibold text-foreground text-lg tracking-tight">Lake Tōya, north shore</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">Field journal, 14 February</p>
      </header>
      <ReadingRuler restLine={4} className="-mx-3 space-y-4 px-3 text-base text-foreground/90 leading-7">
        {entries.map((entry) => (
          <p key={entry.slice(0, 24)}>{entry}</p>
        ))}
      </ReadingRuler>
    </article>
  );
}

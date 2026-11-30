"use client";

import { ExclusiveAccordion, ExclusiveAccordionItem } from "@/components/miyuki-ui/exclusive-accordion";

const questions = [
  {
    id: "timetable",
    title: "When does the first bus leave?",
    answer:
      "The first bus leaves Hakuba station at 7:10 am and reaches the trailhead at 7:52. Buses run every 40 minutes until 3:30 pm, and the last one down leaves the trailhead at 4:45 pm.",
  },
  {
    id: "fares",
    title: "Can I pay on the bus?",
    answer:
      "Yes, in cash or with an IC card. A single is ¥1,380 and a day return is ¥2,300. The change machine takes only ¥1,000 notes, so buy a return at the station counter if you carry larger ones.",
  },
  {
    id: "skis",
    title: "Is there room for skis and luggage?",
    answer:
      "Racks on the back of each bus hold 24 pairs of skis or boards. Poles and day packs travel with you. Suitcases go in the hold, which the driver opens only at the station.",
  },
  {
    id: "dogs",
    title: "Can I bring my dog?",
    answer:
      "Small dogs ride free in a closed carrier on your lap. Larger dogs cannot travel on the bus, but the station office keeps a list of taxis that will take them.",
  },
  {
    id: "closure",
    title: "What happens when the pass is closed?",
    answer:
      "Buses stop at Iwatake, 6 km short of the trailhead, and wait there until the plough has been through. We post closures on the board at the station by 6:30 am.",
  },
];

export default function ExclusiveAccordionDemo() {
  return (
    <ExclusiveAccordion className="max-w-xl">
      {questions.map((q) => (
        <ExclusiveAccordionItem key={q.id} title={q.title} defaultOpen={q.id === "fares"}>
          {q.answer}
        </ExclusiveAccordionItem>
      ))}
    </ExclusiveAccordion>
  );
}

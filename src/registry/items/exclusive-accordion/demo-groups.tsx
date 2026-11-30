"use client";

import { ExclusiveAccordion, ExclusiveAccordionItem } from "@/components/miyuki-ui/exclusive-accordion";

export default function ExclusiveAccordionGroupsDemo() {
  return (
    <div className="grid w-full max-w-3xl gap-x-10 gap-y-9 sm:grid-cols-2">
      <div>
        <h3 className="text-base font-semibold text-foreground">Before you arrive</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">Getting to the inn in Nozawa.</p>
        <ExclusiveAccordion className="mt-4">
          <ExclusiveAccordionItem title="What time is check-in?" defaultOpen>
            From 3 pm until 9 pm. If your train gets in later, call the front desk and we will leave your key in the box
            by the door.
          </ExclusiveAccordionItem>
          <ExclusiveAccordionItem title="Is there parking?">
            Six spaces behind the inn, cleared every morning. Snow chains are required on the last 2 km of road from
            December to March.
          </ExclusiveAccordionItem>
          <ExclusiveAccordionItem title="Do you collect from the station?">
            Our van meets the 2:48 pm and 5:12 pm trains at Iiyama station. Tell us which one when you book.
          </ExclusiveAccordionItem>
        </ExclusiveAccordion>
      </div>
      <div>
        <h3 className="text-base font-semibold text-foreground">During your stay</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">Baths, meals and quiet hours.</p>
        <ExclusiveAccordion className="mt-4">
          <ExclusiveAccordionItem title="When are the baths open?" defaultOpen>
            The indoor bath is open around the clock. The outdoor bath closes from 10 am to 2 pm while we clean it and
            clear the snow from the rocks.
          </ExclusiveAccordionItem>
          <ExclusiveAccordionItem title="Where is dinner served?">
            In your room at 6:30 pm, or at 7:30 pm if you ask before noon. Breakfast is in the dining hall from 7 am.
          </ExclusiveAccordionItem>
          <ExclusiveAccordionItem title="Is there a quiet time?">
            The corridors are quiet from 10 pm. The lounge stays open with tea and books until midnight.
          </ExclusiveAccordionItem>
        </ExclusiveAccordion>
      </div>
    </div>
  );
}

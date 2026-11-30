"use client";

import { ExclusiveAccordion, ExclusiveAccordionItem } from "@/components/miyuki-ui/exclusive-accordion";

export default function ExclusiveAccordionSeparatedDemo() {
  return (
    <ExclusiveAccordion variant="separated" className="max-w-xl">
      <ExclusiveAccordionItem title="Does the session run if it is cloudy?" defaultOpen>
        We decide at 5 pm and send a message to everyone booked. If the sky stays closed, the session moves indoors to
        the planetarium and we refund half the ticket.
      </ExclusiveAccordionItem>
      <ExclusiveAccordionItem title="How warm should I dress?">
        The viewing deck is open to the air and sits at 1,140 m, so expect around −12 °C in February. Bring a down
        jacket, a hat and gloves thin enough to turn a focus knob.
      </ExclusiveAccordionItem>
      <ExclusiveAccordionItem title="Can I bring my own camera?">
        Yes. A tripod fits on the east side of the deck, away from the main telescope. Switch off the screen light once
        you are set up, because it spoils everyone's dark adaptation.
      </ExclusiveAccordionItem>
      <ExclusiveAccordionItem title="Are children welcome?">
        Children from eight years old can join any session with an adult. The step up to the eyepiece is high, so we
        keep a small stool beside the telescope.
      </ExclusiveAccordionItem>
    </ExclusiveAccordion>
  );
}

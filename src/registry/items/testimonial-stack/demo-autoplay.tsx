"use client";

import { TestimonialStack } from "@/components/miyuki-ui/testimonial-stack";
import { avatar } from "@/registry/lib/art";
import { people } from "@/registry/lib/data";

const lines: [string, string][] = [
  [
    "Aiko Tanaka",
    "I check the ridge wind at five and decide by six. It has not been wrong about a closure all winter.",
  ],
  [
    "Chen Wei",
    "Snow on the points used to mean a phone call at three in the morning. Now it means a warning at eight.",
  ],
  ["Priya Raman", "I plan buying trips around the ten-day outlook now. It is honest about what it does not know."],
  [
    "Haruto Ishikawa",
    "Glass and snow have the same problem: everything shows. So you work slowly and you clean as you go.",
  ],
];

const testimonials = lines.map(([name, quote]) => {
  const person = people.find((p) => p.name === name)!;
  return { quote, name, designation: person.role, src: avatar(person.handle, 480) };
});

export default function TestimonialStackAutoplayDemo() {
  return (
    <TestimonialStack
      testimonials={testimonials}
      autoplay
      interval={4000}
      aria-label="What the people who work the mountain say"
      className="max-w-4xl"
    />
  );
}

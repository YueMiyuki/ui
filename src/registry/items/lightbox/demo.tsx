"use client";

import { Lightbox, type LightboxImage, LightboxThumb } from "@/components/miyuki-ui/lightbox";
import { landscape } from "@/registry/lib/art";

const pictures: LightboxImage[] = [
  {
    src: landscape("otaru-canal", { width: 1500, height: 1000, mood: "dusk" }),
    alt: "Ridges fading into an orange evening sky over still water",
    caption: "Otaru canal at a quarter past four, when the gas lamps come on",
  },
  {
    src: landscape("hakuba-ridge", { width: 1500, height: 1000, mood: "dawn" }),
    alt: "Pale mountain ridges under a pink dawn",
    caption: "First light on the Hakuba ridge from the top of the gondola",
  },
  {
    src: landscape("nozawa-lane", { width: 1200, height: 1500, mood: "snow" }),
    alt: "Snow-covered slopes under a white sky",
    caption: "Fresh snow above Nozawa, 41 centimetres overnight",
  },
  {
    src: landscape("shirakawa-night", { width: 1500, height: 1000, mood: "night" }),
    alt: "Dark ridgelines under a starry night sky",
    caption: "Shirakawa valley on the last light-up evening of January",
  },
  {
    src: landscape("toya-aurora", { width: 1600, height: 800, mood: "aurora" }),
    alt: "Green light over a dark mountain lake",
    caption: "Lake Tōya after midnight, seen from the north shore",
  },
  {
    src: landscape("niseko-day", { width: 1500, height: 1000, mood: "day" }),
    alt: "Blue ridges under a clear midday sky",
    caption: "Niseko on a clear Tuesday, with Yōtei in full view",
  },
  {
    src: landscape("kiso-valley", { width: 1200, height: 1500, mood: "dusk" }),
    alt: "Layered hills in a warm evening haze",
    caption: "The Kiso valley from the old post road above Tsumago",
  },
  {
    src: landscape("yakushima-cedar", { width: 1500, height: 1000, mood: "day" }),
    alt: "Green hills under a soft blue sky",
    caption: "Yakushima from the ferry, two hours out of Kagoshima",
  },
];

export default function LightboxDemo() {
  return (
    <Lightbox images={pictures} thumbnails>
      <div className="grid w-full max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4">
        {pictures.map((picture, i) => (
          <LightboxThumb key={picture.src} index={i} className="aspect-[4/3] w-full" />
        ))}
      </div>
    </Lightbox>
  );
}

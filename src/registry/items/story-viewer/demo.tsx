"use client";

import { useState } from "react";
import { LinkButton } from "@/components/miyuki-ui/link-button";
import { type Story, StoryViewer } from "@/components/miyuki-ui/story-viewer";
import { landscape } from "@/registry/lib/art";
import { people } from "@/registry/lib/data";

const day = (mood: "dawn" | "day" | "dusk" | "night") => landscape("hakuba-ridge", { width: 600, height: 1066, mood });

const stories: Story[] = [
  {
    id: "dawn",
    image: day("dawn"),
    alt: "Ridgelines turning pink before sunrise",
    caption: "Skins on at 05:40. The north ridge was still blue.",
  },
  {
    id: "day",
    image: day("day"),
    alt: "Snowy peaks under a clear midday sky",
    caption: "On the summit by ten, and not a breath of wind.",
  },
  {
    id: "dusk",
    image: day("dusk"),
    alt: "The same ridges glowing orange at dusk",
    caption: "Last run down to Hakuba as the village lights came on.",
  },
  {
    id: "night",
    image: day("night"),
    alt: "Dark mountains under a sky full of stars",
    caption: "Hot spring, then stars over the valley.",
  },
];

export default function StoryViewerDemo() {
  const [index, setIndex] = useState(0);
  const [ended, setEnded] = useState(false);
  const aiko = people[0];

  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 px-4 py-6">
      <div className="aspect-[9/16] h-[calc(100%-2rem)] max-h-[534px] max-w-full">
        <StoryViewer
          aria-label={`${aiko.name}'s day in Hakuba`}
          stories={stories}
          index={index}
          onIndexChange={setIndex}
          onComplete={() => setEnded(true)}
          author={{ name: aiko.name, avatar: aiko.avatar, time: "Yesterday" }}
        />
      </div>
      <div className="flex h-5 items-center">
        {ended ? (
          <LinkButton
            tone="muted"
            size="sm"
            onPress={() => {
              setEnded(false);
              setIndex(0);
            }}
          >
            Replay
          </LinkButton>
        ) : null}
      </div>
    </div>
  );
}

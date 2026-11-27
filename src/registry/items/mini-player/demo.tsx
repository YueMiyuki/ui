"use client";

import { MiniPlayer, type MiniPlayerTrack } from "@/components/miyuki-ui/mini-player";
import { abstract } from "@/registry/lib/art";

const tracks: MiniPlayerTrack[] = [
  {
    id: "first-snow",
    title: "First snow over Otaru",
    artist: "Harbour Lights Quartet",
    cover: abstract("first-snow", { width: 96, height: 96 }),
    duration: 214,
  },
  {
    id: "night-train",
    title: "Night train to Aomori",
    artist: "Mei Watanabe",
    cover: abstract("night-train", { width: 96, height: 96 }),
    duration: 187,
  },
  {
    id: "steam",
    title: "Steam over the Nozawa baths",
    artist: "Kiso Valley Strings",
    cover: abstract("nozawa-steam", { width: 96, height: 96 }),
    duration: 242,
  },
];

export default function MiniPlayerDemo() {
  return <MiniPlayer tracks={tracks} aria-label="Winter evening playlist" />;
}

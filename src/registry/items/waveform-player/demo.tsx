"use client";

import { useState } from "react";
import { WaveformPlayer } from "@/components/miyuki-ui/waveform-player";
import { people } from "@/registry/lib/data";

const notes = [
  { id: "aiko", person: people[0], seed: "north-ridge", duration: 42, heard: 14, bars: 48, width: "max-w-[400px]" },
  { id: "lars", person: people[5], seed: "patrol-reply", duration: 17, heard: 0, bars: 28, width: "max-w-[300px]" },
];

export default function WaveformPlayerDemo() {
  const [current, setCurrent] = useState<string | null>(null);

  return (
    <div className="flex w-full max-w-[460px] flex-col gap-5">
      {notes.map((note) => (
        <div key={note.id} className="flex items-start gap-3">
          <img src={note.person.avatar} alt="" className="mt-0.5 size-8 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{note.person.name}</p>
            <p className="text-xs text-muted-foreground">{note.person.role}</p>
            <div
              className={`mt-2 rounded-2xl rounded-tl-md border border-border bg-card py-2 ps-2 pe-3.5 shadow-xs ${note.width}`}
            >
              <WaveformPlayer
                aria-label={`Voice note from ${note.person.name}`}
                seed={note.seed}
                duration={note.duration}
                defaultPosition={note.heard}
                bars={note.bars}
                playing={current === note.id}
                onPlayingChange={(playing) => setCurrent((id) => (playing ? note.id : id === note.id ? null : id))}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

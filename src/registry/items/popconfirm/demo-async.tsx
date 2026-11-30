"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { Popconfirm } from "@/components/miyuki-ui/popconfirm";
import { landscape, type Mood } from "@/registry/lib/art";

const album: { id: string; title: string; size: string; mood: Mood }[] = [
  { id: "ridge", title: "First light, Happo ridge", size: "3.1 MB", mood: "dawn" },
  { id: "hut", title: "The hut at 2,450 m", size: "2.7 MB", mood: "snow" },
  { id: "lake", title: "Lake Tōya at dusk", size: "2.9 MB", mood: "dusk" },
];

const later = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export default function PopconfirmAsyncDemo() {
  const [photos, setPhotos] = useState(album);

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground">The album is empty.</p>
        <Button size="sm" variant="secondary" onPress={() => setPhotos(album)}>
          Put the photos back
        </Button>
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-3">
      {photos.map((p) => (
        <figure key={p.id} className="overflow-clip rounded-xl border border-border bg-card shadow-sm">
          <img
            src={landscape(`popconfirm-${p.id}`, { width: 400, height: 260, mood: p.mood })}
            alt={p.title}
            className="aspect-[20/13] w-full bg-muted object-cover"
          />
          <figcaption className="flex items-center gap-2 p-3.5 pe-2">
            <div className="min-w-0 flex-1">
              <p className="overflow-x-clip text-sm font-medium text-ellipsis whitespace-nowrap text-foreground [text-box:trim-start_cap_alphabetic]">
                {p.title}
              </p>
              <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums [text-box:trim-end_cap_alphabetic]">
                {p.size}
              </p>
            </div>
            <Popconfirm
              tone="destructive"
              title="Delete this photo?"
              description="It is removed from the Hakuba album for everyone in the group."
              confirmLabel="Delete"
              onConfirm={() => later(1400).then(() => setPhotos((list) => list.filter((x) => x.id !== p.id)))}
            >
              <IconButton size="sm" variant="ghost" aria-label={`Delete ${p.title}`} className="-my-1.5">
                <Trash2 />
              </IconButton>
            </Popconfirm>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

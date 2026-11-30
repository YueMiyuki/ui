"use client";

import { PhotoUpload } from "@/components/miyuki-ui/photo-upload";
import { landscape } from "@/registry/lib/art";

const MB = 1024 * 1024;

const frames = [
  { name: "hakuba-ridge.jpg", mood: "day", progress: 0.2, size: 9.6, speed: 2.4 },
  { name: "otaru-canal.jpg", mood: "dusk", progress: 0.55, size: 7.9, speed: 1.7 },
  { name: "lake-toya.jpg", mood: "dawn", progress: 0.85, size: 11.2, speed: 2.9 },
] as const;

export default function PhotoUploadStatesDemo() {
  return (
    <div className="grid w-full max-w-[900px] gap-4 sm:grid-cols-3">
      {frames.map((frame) => (
        <PhotoUpload
          key={frame.name}
          value={{
            src: landscape(frame.name, { width: 1200, height: 750, mood: frame.mood }),
            name: frame.name,
            size: Math.round(frame.size * MB),
          }}
          progress={frame.progress}
          status="uploading"
          speed={frame.speed * MB}
        />
      ))}
    </div>
  );
}

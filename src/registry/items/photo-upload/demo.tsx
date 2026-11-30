"use client";

import { useEffect, useRef, useState } from "react";
import { createRng } from "@/components/miyuki-ui/lib/prng";
import { LinkButton } from "@/components/miyuki-ui/link-button";
import { PhotoUpload, type PhotoUploadStatus, type PhotoUploadValue } from "@/components/miyuki-ui/photo-upload";
import { landscape } from "@/registry/lib/art";

const MB = 1024 * 1024;

const sample: PhotoUploadValue = {
  src: landscape("nozawa-lanes", { width: 1600, height: 1000, mood: "dusk" }),
  name: "nozawa-lanes-at-dusk.jpg",
  size: Math.round(13.4 * MB),
  width: 6000,
  height: 3750,
};

export default function PhotoUploadDemo() {
  const [value, setValue] = useState<PhotoUploadValue | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<PhotoUploadStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = (next: PhotoUploadValue) => {
    clearTimeout(timer.current);
    setValue(next);
    setProgress(0);
    setStatus("uploading");
    const rng = createRng(next.name);
    const pace = next === sample ? 1 : next.size / (13.2 * MB);
    let sent = 0;
    let rate = rng.range(1.6, 2.6) * MB;
    const arrive = (ms: number) => {
      rate = Math.min(3.2 * MB, Math.max(1.2 * MB, rate + (2.2 * MB - rate) * 0.25 + rng.range(-0.6, 0.6) * MB));
      sent = Math.min(next.size, sent + (rate * pace * ms) / 1000);
      setProgress(sent / next.size);
      if (sent >= next.size) {
        setStatus("done");
        return;
      }
      const wait = rng.range(160, 480);
      timer.current = setTimeout(() => arrive(wait), wait);
    };
    timer.current = setTimeout(() => arrive(400), 400);
  };

  const remove = () => {
    clearTimeout(timer.current);
    setValue(null);
    setStatus("idle");
    setProgress(0);
  };

  return (
    <div className="flex w-full max-w-[460px] flex-col items-center gap-4">
      <PhotoUpload
        value={value}
        progress={progress}
        status={status}
        maxSize={25 * MB}
        onSelect={(file) => start({ file, name: file.name, size: file.size })}
        onRemove={remove}
      />
      <LinkButton size="sm" isDisabled={value !== null} onPress={() => start(sample)}>
        Use a sample picture
      </LinkButton>
    </div>
  );
}

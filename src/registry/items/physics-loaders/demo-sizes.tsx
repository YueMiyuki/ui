"use client";

import { Button } from "@/components/miyuki-ui/button";
import { DropsLoader, JellyLoader, PebbleLoader } from "@/components/miyuki-ui/physics-loaders";

const sizes = [16, 24, 32, 48];

export default function PhysicsLoadersSizesDemo() {
  return (
    <div className="flex w-full max-w-lg flex-col items-center gap-10">
      <div className="flex flex-wrap items-end justify-center gap-x-10 gap-y-6">
        <div className="flex items-end gap-4">
          {sizes.map((size) => (
            <DropsLoader key={size} size={size} label="Loading the rain gauge" />
          ))}
        </div>
        <div className="flex items-end gap-4">
          {sizes.map((size) => (
            <JellyLoader key={size} size={size} label="Loading the menu" />
          ))}
        </div>
      </div>
      <div className="flex items-end gap-6">
        <DropsLoader size={32} className="text-foreground" label="Loading the rain gauge" />
        <JellyLoader size={32} className="text-foreground" label="Loading the menu" />
        <DropsLoader size={32} className="text-muted-foreground" label="Loading the rain gauge" />
        <JellyLoader size={32} className="text-muted-foreground" label="Loading the menu" />
      </div>
      <Button variant="secondary" iconStart={<PebbleLoader size={16} className="text-current" aria-hidden="true" />}>
        Saving route
      </Button>
    </div>
  );
}

"use client";

import { FileImage, FileText, Route } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { InlineConfirm } from "@/components/miyuki-ui/inline-confirm";
import { cn } from "@/lib/utils";

const files = [
  { id: "route", name: "hakuba-traverse.gpx", meta: "Route, 184 KB, edited yesterday", Icon: Route },
  { id: "photo", name: "otaru-canal-at-dusk.jpg", meta: "Photo, 3.2 MB, from Mateo Álvarez", Icon: FileImage },
  { id: "receipts", name: "ryokan-receipts-january.pdf", meta: "Receipts, 412 KB", Icon: FileText },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function InlineConfirmRowsDemo() {
  const [gone, setGone] = useState<string[]>([]);
  const [deleted, setDeleted] = useState<string[]>([]);
  const left = files.filter((f) => !gone.includes(f.id));

  const mark = (id: string, on: boolean) => setDeleted((list) => (on ? [...list, id] : list.filter((x) => x !== id)));

  return (
    <div className="w-full max-w-[560px] rounded-xl border border-border bg-card p-1.5 shadow-sm">
      <ul aria-label="Trip files">
        <AnimatePresence initial={false}>
          {left.map(({ id, name, meta, Icon }) => (
            <motion.li
              key={id}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="overflow-clip"
            >
              <div className="flex items-center gap-3 rounded-lg px-2.5 py-2">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-opacity duration-200 max-sm:hidden",
                    deleted.includes(id) && "opacity-45",
                  )}
                />
                <div
                  className={cn("min-w-0 flex-1 transition-opacity duration-200", deleted.includes(id) && "opacity-45")}
                >
                  <p className="truncate text-sm font-medium">{name}</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {deleted.includes(id) ? "Deleted" : meta}
                  </p>
                </div>
                <InlineConfirm
                  size="sm"
                  label="Delete"
                  question="Delete file?"
                  onConfirm={async () => {
                    await wait(600);
                    mark(id, true);
                  }}
                  onUndo={async () => {
                    await wait(500);
                    mark(id, false);
                  }}
                  onSettled={() => setGone((list) => [...list, id])}
                />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {left.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground [text-box:trim-start_cap_alphabetic]">
            All three files are gone from the trip folder.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setGone([]);
              setDeleted([]);
            }}
          >
            Bring them back
          </Button>
        </div>
      )}
    </div>
  );
}

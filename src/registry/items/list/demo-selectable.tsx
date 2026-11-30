"use client";

import { Download, FileArchive, FileImage, FileSpreadsheet, FileText } from "lucide-react";
import { useId, useState } from "react";
import type { Selection } from "react-aria-components";
import { Button } from "@/components/miyuki-ui/button";
import { List, ListItem } from "@/components/miyuki-ui/list";

const icons = { pdf: FileText, zip: FileArchive, sheet: FileSpreadsheet, image: FileImage };

const files = [
  {
    id: "survey",
    name: "North ridge route survey.pdf",
    kind: "pdf",
    note: "Ingrid Solberg, 2 days ago",
    size: "2.4 MB",
  },
  {
    id: "photos",
    name: "Ridge photos, 26 November.zip",
    kind: "zip",
    note: "Mateo Álvarez, 3 days ago",
    size: "148 MB",
  },
  {
    id: "bookings",
    name: "Hut bookings, February.xlsx",
    kind: "sheet",
    note: "Élodie Martin, last week",
    size: "86 KB",
  },
  {
    id: "bulletin",
    name: "Avalanche bulletin, 27 Nov.pdf",
    kind: "pdf",
    note: "Lars Eriksen, 3 days ago",
    size: "412 KB",
  },
  { id: "depth", name: "Snow depth log.csv", kind: "sheet", note: "Yuna Sato, today at 06:10", size: "12 KB" },
  { id: "map", name: "Approach map.png", kind: "image", note: "Ingrid Solberg, last week", size: "3.1 MB" },
] as const;

export default function ListSelectableDemo() {
  const heading = useId();
  const [selected, setSelected] = useState<Selection>(new Set(["survey", "bulletin"]));
  const count = selected === "all" ? files.length : selected.size;

  return (
    <section className="w-full max-w-lg">
      <div className="mb-3 flex items-end justify-between gap-4 px-1">
        <div className="min-w-0">
          <h3 id={heading} className="text-sm leading-5 font-medium text-foreground">
            Route survey, winter 2026
          </h3>
          <p className="text-[13px] leading-5 text-muted-foreground tabular-nums" aria-live="polite">
            {count === 0 ? "6 files" : `${count} of 6 selected`}
          </p>
        </div>
        <Button variant="secondary" size="sm" iconStart={<Download />} isDisabled={count === 0}>
          Download
        </Button>
      </div>
      <List aria-labelledby={heading} selectionMode="multiple" selectedKeys={selected} onSelectionChange={setSelected}>
        {files.map((file) => {
          const Icon = icons[file.kind];
          return (
            <ListItem
              key={file.id}
              id={file.id}
              media={
                <span className="flex size-9 items-center justify-center rounded-lg bg-muted ring-1 ring-border ring-inset">
                  <Icon strokeWidth={1.75} />
                </span>
              }
              title={file.name}
              description={file.note}
              meta={file.size}
            />
          );
        })}
      </List>
    </section>
  );
}

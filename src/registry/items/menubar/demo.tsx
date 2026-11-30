"use client";

import { useState } from "react";
import type { Selection } from "react-aria-components";
import {
  Menubar,
  MenubarItem,
  MenubarMenu,
  MenubarSection,
  MenubarSeparator,
  MenubarSubmenu,
} from "@/components/miyuki-ui/menubar";

const zooms = ["75", "100", "125", "150"];

export default function MenubarDemo() {
  const [view, setView] = useState<Selection>(new Set(["ruler"]));
  const [zoom, setZoom] = useState<Selection>(new Set(["100"]));
  const shows = (key: string) => view === "all" || view.has(key);
  const scale = Number(zoom === "all" ? "100" : ([...zoom][0] ?? "100")) / 100;

  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <Menubar aria-label="Editor" className="w-full">
        <MenubarMenu label="File">
          <MenubarItem shortcut="⌘N">New note</MenubarItem>
          <MenubarItem shortcut="⌘O">Open…</MenubarItem>
          <MenubarSeparator />
          <MenubarItem shortcut="⌘S">Save</MenubarItem>
          <MenubarSubmenu label="Export as">
            <MenubarItem>PDF</MenubarItem>
            <MenubarItem>Markdown</MenubarItem>
            <MenubarItem>Plain text</MenubarItem>
          </MenubarSubmenu>
          <MenubarSeparator />
          <MenubarItem shortcut="⌘P">Print…</MenubarItem>
        </MenubarMenu>
        <MenubarMenu label="Edit">
          <MenubarItem shortcut="⌘Z">Undo</MenubarItem>
          <MenubarItem shortcut="⇧⌘Z" isDisabled>
            Redo
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem shortcut="⌘X">Cut</MenubarItem>
          <MenubarItem shortcut="⌘C">Copy</MenubarItem>
          <MenubarItem shortcut="⌘V">Paste</MenubarItem>
          <MenubarSeparator />
          <MenubarItem shortcut="⌘F">Find…</MenubarItem>
        </MenubarMenu>
        <MenubarMenu label="View">
          <MenubarSection selectionMode="multiple" selectedKeys={view} onSelectionChange={setView}>
            <MenubarItem id="ruler">Show ruler</MenubarItem>
            <MenubarItem id="count">Show word count</MenubarItem>
          </MenubarSection>
          <MenubarSeparator />
          <MenubarSection
            title="Zoom"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={zoom}
            onSelectionChange={setZoom}
          >
            {zooms.map((z) => (
              <MenubarItem key={z} id={z}>
                {`${z}%`}
              </MenubarItem>
            ))}
          </MenubarSection>
        </MenubarMenu>
        <MenubarMenu label="Help">
          <MenubarItem shortcut="⌘/">Keyboard shortcuts</MenubarItem>
          <MenubarItem>Writing guide</MenubarItem>
          <MenubarSeparator />
          <MenubarItem>Send feedback</MenubarItem>
        </MenubarMenu>
      </Menubar>

      <div className="rounded-xl border border-border bg-card p-6 [text-box:trim-both_cap_alphabetic]">
        {shows("ruler") && (
          <div
            aria-hidden="true"
            className="mb-5 h-2.5 border-b border-border-strong bg-left-bottom bg-repeat-x"
            style={{
              backgroundImage:
                "linear-gradient(to right, var(--border-strong) 1px, transparent 1px), linear-gradient(to right, var(--border-strong) 1px, transparent 1px)",
              backgroundSize: "48px 100%, 8px 4px",
            }}
          />
        )}
        <div style={{ fontSize: `${15 * scale}px` }} className="leading-[1.6]">
          <h3 className="font-semibold">Hakuba, day two</h3>
          <p className="mt-1 text-muted-foreground">
            Thirty centimetres of new snow overnight. The gondola opened at 8:15 and the queue at the top station was
            short.
          </p>
        </div>
        {shows("count") && <p className="mt-4 text-xs text-muted-foreground tabular-nums">24 words</p>}
      </div>
    </div>
  );
}

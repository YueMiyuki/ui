"use client";

import { Eraser, Grid3x3, Hand, MousePointer2, PenLine, Redo2, Square, Type, Undo2 } from "lucide-react";
import { useState } from "react";
import type { Key } from "react-aria-components";
import { IconButton } from "@/components/miyuki-ui/icon-button";
import { Toggle, ToggleGroup, Toolbar, ToolbarGroup, ToolbarSeparator } from "@/components/miyuki-ui/toolbar";
import { Tooltip, TooltipTrigger } from "@/components/miyuki-ui/tooltip";
import { cn } from "@/lib/utils";

const tools = [
  { id: "select", label: "Select", shortcut: "V", icon: <MousePointer2 />, cursor: "cursor-default" },
  { id: "pan", label: "Pan", shortcut: "H", icon: <Hand />, cursor: "cursor-grab" },
  { id: "pen", label: "Pen", shortcut: "P", icon: <PenLine />, cursor: "cursor-crosshair" },
  { id: "rectangle", label: "Rectangle", shortcut: "R", icon: <Square />, cursor: "cursor-crosshair" },
  { id: "text", label: "Text", shortcut: "T", icon: <Type />, cursor: "cursor-text" },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: <Eraser />, cursor: "cursor-cell" },
];

export default function ToolbarVerticalDemo() {
  const [tool, setTool] = useState<Set<Key>>(new Set(["pen"]));
  const [snap, setSnap] = useState(true);
  const current = tools.find((t) => tool.has(t.id)) ?? tools[0];

  return (
    <div className="flex w-full max-w-xl items-stretch gap-3">
      <Toolbar orientation="vertical" aria-label="Drawing tools">
        <ToggleGroup aria-label="Tool" disallowEmptySelection selectedKeys={tool} onSelectionChange={setTool}>
          {tools.map((t) => (
            <TooltipTrigger key={t.id}>
              <Toggle id={t.id} aria-label={t.label} icon={t.icon} />
              <Tooltip placement="end" shortcut={t.shortcut}>
                {t.label}
              </Tooltip>
            </TooltipTrigger>
          ))}
        </ToggleGroup>
        <ToolbarSeparator />
        <Toggle aria-label="Snap to grid" icon={<Grid3x3 />} isSelected={snap} onChange={setSnap} />
        <ToolbarSeparator />
        <ToolbarGroup aria-label="History">
          <IconButton variant="ghost" size="sm" aria-label="Undo">
            <Undo2 />
          </IconButton>
          <IconButton variant="ghost" size="sm" aria-label="Redo" isDisabled>
            <Redo2 />
          </IconButton>
        </ToolbarGroup>
      </Toolbar>
      <div
        className={cn("relative min-h-72 flex-1 overflow-clip rounded-xl bg-muted", current.cursor)}
        style={
          snap
            ? {
                backgroundImage: "radial-gradient(circle, var(--border-strong) 1px, transparent 1.5px)",
                backgroundSize: "16px 16px",
                backgroundPosition: "8px 8px",
              }
            : undefined
        }
      >
        <svg viewBox="0 0 320 240" fill="none" className="absolute inset-0 size-full" aria-hidden="true">
          <g className="stroke-border-strong" strokeWidth={1}>
            <path d="M70 190C60 140 120 90 180 92s100 48 82 90c-16 32-166 40-192 8Z" />
            <path d="M104 180c-4-34 36-64 78-62s64 32 50 58c-12 22-116 28-128 4Z" />
            <path d="M140 170c0-18 20-30 42-28s32 16 24 28c-8 12-56 16-66 0Z" />
          </g>
          <path
            d="M36 212c34-4 60-16 84-36s40-28 56-22"
            className="stroke-brand"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle cx={36} cy={212} r={4.5} className="fill-card stroke-brand" strokeWidth={2} />
          <circle cx={177} cy={154} r={4.5} className="fill-brand" />
        </svg>
        <span className="absolute start-3 bottom-3 rounded-md bg-card px-2 py-1 text-xs font-medium shadow-xs">
          {current.label}
        </span>
      </div>
    </div>
  );
}

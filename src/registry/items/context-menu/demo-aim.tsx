"use client";

import {
  Code,
  Copy,
  Folder,
  FolderInput,
  Link2,
  Mail,
  MessageSquare,
  Pencil,
  Share,
  SquareArrowOutUpRight,
  Tag,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSubmenu,
} from "@/components/miyuki-ui/context-menu";
import { Switch } from "@/components/miyuki-ui/switch";

export default function ContextMenuAimDemo() {
  const [aim, setAim] = useState(true);
  return (
    <div className="flex w-full max-w-xl flex-col items-start gap-4">
      <Switch isSelected={aim} onChange={setAim}>
        Pointer aim
      </Switch>
      <ContextMenu
        aria-label="File actions"
        aim={aim}
        className="w-full"
        menu={
          <>
            <ContextMenuItem icon={<SquareArrowOutUpRight />}>Open</ContextMenuItem>
            <ContextMenuItem icon={<Copy />} shortcut="⌘D">
              Duplicate
            </ContextMenuItem>
            <ContextMenuItem icon={<Pencil />}>Rename</ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuSubmenu label="Share" icon={<Share />}>
              <ContextMenuItem icon={<Link2 />}>Copy link</ContextMenuItem>
              <ContextMenuItem icon={<Mail />}>Email</ContextMenuItem>
              <ContextMenuItem icon={<MessageSquare />}>Message</ContextMenuItem>
              <ContextMenuItem icon={<UserPlus />}>Invite people</ContextMenuItem>
              <ContextMenuItem icon={<Code />}>Embed</ContextMenuItem>
            </ContextMenuSubmenu>
            <ContextMenuSubmenu label="Move to" icon={<FolderInput />}>
              <ContextMenuItem icon={<Folder />}>Reports</ContextMenuItem>
              <ContextMenuItem icon={<Folder />}>Field notes</ContextMenuItem>
              <ContextMenuItem icon={<Folder />}>Archive</ContextMenuItem>
            </ContextMenuSubmenu>
            <ContextMenuSubmenu label="Label" icon={<Tag />}>
              <ContextMenuItem>Urgent</ContextMenuItem>
              <ContextMenuItem>In review</ContextMenuItem>
              <ContextMenuItem>Done</ContextMenuItem>
            </ContextMenuSubmenu>
            <ContextMenuSeparator />
            <ContextMenuItem icon={<Trash2 />} tone="destructive">
              Move to trash
            </ContextMenuItem>
          </>
        }
      >
        <div className="flex h-56 w-full items-start rounded-xl border border-dashed border-border-strong bg-muted/50 p-4 text-[13px] text-muted-foreground">
          <p className="max-w-56 [text-box:trim-both_cap_alphabetic]">
            Right-click here, open Share, then move straight to its list across the items below it.
          </p>
        </div>
      </ContextMenu>
    </div>
  );
}

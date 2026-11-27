"use client";

import { Archive, Mail, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { LinkButton } from "@/components/miyuki-ui/link-button";
import { SwipeList, SwipeRow } from "@/components/miyuki-ui/swipe-actions";
import { cn } from "@/lib/utils";
import { people } from "@/registry/lib/data";

const inbox = [
  {
    id: "ridge",
    from: people[0].name,
    text: "The ridge above Hakuba opens again at 9:00. Bring crampons for the top section.",
    time: "07:42",
    unread: true,
  },
  {
    id: "platform",
    from: people[1].name,
    text: "Platform 2 is closed tomorrow, so the 06:42 leaves from platform 4.",
    time: "07:15",
    unread: true,
  },
  {
    id: "snow",
    from: people[2].name,
    text: "Snow from 18:00 tonight, 20 to 30 cm by morning above 1,200 m.",
    time: "06:58",
    unread: false,
  },
  {
    id: "tea",
    from: people[10].name,
    text: "The first flush from Shirakawa has arrived. Shall I keep two tins for you?",
    time: "Mon",
    unread: false,
  },
  {
    id: "room",
    from: people[11].name,
    text: "Your room is ready from 15:00 and the outdoor bath is open until 23:00.",
    time: "Sun",
    unread: false,
  },
];

type Message = (typeof inbox)[number];

export default function SwipeActionsDemo() {
  const [messages, setMessages] = useState(inbox);
  const [undo, setUndo] = useState<{ message: Message; index: number; verb: string } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(timer);
  }, [undo]);

  const remove = (message: Message, verb: string) => {
    setUndo({ message, index: messages.findIndex((m) => m.id === message.id), verb });
    setMessages((list) => list.filter((m) => m.id !== message.id));
  };

  const restore = () => {
    if (!undo) return;
    setMessages((list) => [...list.slice(0, undo.index), undo.message, ...list.slice(undo.index)]);
    setUndo(null);
  };

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-2">
      <SwipeList aria-label="Inbox">
        {messages.map((m) => (
          <SwipeRow
            key={m.id}
            leadingActions={[
              {
                id: "read",
                label: m.unread ? "Mark read" : "Mark unread",
                icon: <Mail />,
                onAction: () =>
                  setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, unread: !x.unread } : x))),
              },
            ]}
            actions={[
              {
                id: "archive",
                label: "Archive",
                icon: <Archive />,
                tone: "brand",
                announcement: `Archived the message from ${m.from}.`,
                onAction: () => remove(m, "Archived"),
              },
              {
                id: "delete",
                label: "Delete",
                icon: <Trash2 />,
                tone: "destructive",
                announcement: `Deleted the message from ${m.from}.`,
                onAction: () => remove(m, "Deleted"),
              },
            ]}
          >
            <div className="flex items-start gap-3 py-2 pr-4 pl-3">
              <span
                className={cn(
                  "mt-[7px] size-2 shrink-0 rounded-full bg-brand transition-transform duration-200 ease-settle",
                  m.unread ? "scale-100" : "scale-0",
                )}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{m.from}</span>
                <span className="line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">{m.text}</span>
              </div>
              <span className="pt-px text-xs text-muted-foreground tabular-nums">{m.time}</span>
            </div>
          </SwipeRow>
        ))}
      </SwipeList>
      <div className="flex h-7 items-center px-1">
        <AnimatePresence>
          {undo && (
            <motion.p
              key={undo.message.id}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="flex items-center gap-2 text-[13px] text-muted-foreground"
            >
              {undo.verb} the message from {undo.message.from}.
              <LinkButton tone="brand" size="sm" onPress={restore}>
                Undo
              </LinkButton>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

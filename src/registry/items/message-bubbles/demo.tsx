"use client";

import { ArrowUp } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { MessageThread, type ThreadMessage } from "@/components/miyuki-ui/message-bubbles";
import { people } from "@/registry/lib/data";

const lars = people[5];

const replies = [
  "Sounds good. Meet you by the ticket windows.",
  "The car park filled early yesterday, so take the 07:20 bus if you can.",
  "Got it. The summit lift opens at 08:30 if the wind allows.",
];

const opening: ThreadMessage[] = [
  { id: "1", from: "them", text: "Morning. Are you still on for the 08:10 gondola at Happo?" },
  { id: "2", from: "me", text: "Yes, I'll be at the base station by 07:50." },
  { id: "3", from: "me", text: "Bringing the spare skins you asked about.", status: "Read" },
  { id: "4", from: "them", text: "Perfect. I'll pick up two day passes on the way." },
];

export default function MessageBubblesDemo() {
  const [messages, setMessages] = useState(opening);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sent = useRef(0);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const n = ++sent.current;
    setDraft("");
    setMessages((list) => [
      ...list.map(({ status, ...m }) => m),
      { id: `me-${n}`, from: "me", text, status: "Delivered" },
    ]);
    timers.current.forEach(clearTimeout);
    timers.current = [
      setTimeout(() => setTyping(true), 1000),
      setTimeout(() => {
        setTyping(false);
        setMessages((list) => [...list, { id: `them-${n}`, from: "them", text: replies[(n - 1) % replies.length] }]);
      }, 2000),
    ];
  };

  return (
    <div className="flex size-full items-center justify-center p-4">
      <div className="flex h-full max-h-[500px] w-full max-w-[380px] flex-col overflow-clip rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <img src={lars.avatar} alt="" className="size-9 rounded-full" />
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{lars.name}</span>
            <span className="text-[13px] text-muted-foreground">{lars.role}</span>
          </div>
        </div>
        <MessageThread aria-label={`Messages with ${lars.name}`} messages={messages} typing={typing} className="flex-1">
          <form onSubmit={send} className="flex items-center gap-2 border-t border-border p-3">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message"
              aria-label="Message"
              className="h-10 min-w-0 flex-1 rounded-full border border-input bg-card px-4 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-ring"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!draft.trim()}
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xs outline-none transition-[transform,background-color,opacity] duration-150 hover:bg-brand/90 focus-visible:ring-[3px] focus-visible:ring-ring active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50"
            >
              <ArrowUp className="size-[18px]" strokeWidth={2} />
            </button>
          </form>
        </MessageThread>
      </div>
    </div>
  );
}

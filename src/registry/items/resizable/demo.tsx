"use client";

import { Archive, CalendarCheck, CloudSnow, FileText, Inbox, Send, TrainFront } from "lucide-react";
import { useState } from "react";
import { ResizableGroup, ResizableHandle, ResizablePanel } from "@/components/miyuki-ui/resizable";
import { ScrollArea } from "@/components/miyuki-ui/scroll-area";
import { cn } from "@/lib/utils";
import { people } from "@/registry/lib/data";

const folders = [
  { name: "Inbox", icon: Inbox, count: 12 },
  { name: "Bookings", icon: CalendarCheck, count: 3 },
  { name: "Weather alerts", icon: CloudSnow, count: 2 },
  { name: "Timetables", icon: TrainFront },
  { name: "Drafts", icon: FileText, count: 1 },
  { name: "Sent", icon: Send },
  { name: "Archive", icon: Archive },
];

const byName = (name: string) => people.find((p) => p.name === name) ?? people[0];

const messages = [
  {
    from: byName("Kenji Mori"),
    time: "9:41",
    subject: "Revised timetable for the 9:12",
    body: [
      "From Monday the 9:12 to Sapporo leaves from platform 3 instead of 1. The connection from the Yoichi local holds for four minutes, so nobody should miss it.",
      "Printed copies are at the ticket window. The board in the hall changes on Sunday night after the last train.",
    ],
  },
  {
    from: byName("Yuna Sato"),
    time: "8:15",
    subject: "Heavy snow warning for Hakuba",
    body: [
      "Forty to sixty centimetres are expected above 1,200 metres tonight, with strong north-westerly wind until about four in the morning.",
      "The upper lifts will open late. I will send the next update at six.",
    ],
  },
  {
    from: byName("Élodie Martin"),
    time: "Yesterday",
    subject: "Your room at Shizuku is ready",
    body: [
      "Check-in is from three. The outdoor bath stays open until eleven, and breakfast is served in the garden room from seven.",
    ],
  },
  {
    from: byName("Aiko Tanaka"),
    time: "Yesterday",
    subject: "Route notes for Saturday",
    body: [
      "We start from the gondola at 7:30 and should reach the hut by noon. Bring crampons; the ridge was icy on Thursday.",
    ],
  },
  {
    from: byName("Chen Wei"),
    time: "Mon",
    subject: "Signal work between Teine and Hoshimi",
    body: ["Single-line working on Tuesday night from 23:40. The last two locals run eight minutes later than shown."],
  },
  {
    from: byName("Priya Raman"),
    time: "Mon",
    subject: "First flush samples are on their way",
    body: ["Six samples left Uji this morning and should reach you on Thursday. The third one is the one I mentioned."],
  },
  {
    from: byName("Ingrid Solberg"),
    time: "Sun",
    subject: "New contour sheets for Kiso",
    body: ["The 1:25,000 sheets are done. I moved the forest trail where the bridge was rebuilt last autumn."],
  },
];

export default function ResizableDemo() {
  const [folder, setFolder] = useState("Inbox");
  const [open, setOpen] = useState(0);
  const message = messages[open];

  return (
    <div className="relative size-full">
      <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-8">
        <div className="size-full max-w-[920px] overflow-clip rounded-xl border border-border bg-card shadow-sm">
          <ResizableGroup>
            <ResizablePanel
              defaultSize={22}
              minSize={15}
              maxSize={32}
              collapsible
              aria-label="Folders"
              className="bg-muted/40"
            >
              <ul className="@container flex flex-col gap-0.5 p-2">
                {folders.map(({ name, icon: Icon, count }) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => setFolder(name)}
                      aria-current={folder === name || undefined}
                      className={cn(
                        "flex h-8 w-full items-center gap-2.5 rounded-md ps-2.5 pe-3 text-sm outline-none transition-colors duration-150 @max-[120px]:justify-center @max-[120px]:px-0",
                        "hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
                        folder === name ? "bg-brand-soft text-foreground hover:bg-brand-soft" : "text-foreground/80",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 overflow-x-clip text-ellipsis whitespace-nowrap text-start @max-[120px]:sr-only">
                        {name}
                      </span>
                      {count ? (
                        <span className="text-xs text-muted-foreground tabular-nums @max-[150px]:hidden">{count}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={34} minSize={24} aria-label="Messages">
              <ScrollArea aria-label={folder} className="h-full">
                <ul className="@container flex flex-col p-2">
                  {messages.map((m, i) => (
                    <li key={m.subject}>
                      <button
                        type="button"
                        onClick={() => setOpen(i)}
                        aria-current={open === i || undefined}
                        className={cn(
                          "w-full rounded-lg p-3 text-start outline-none transition-colors duration-150",
                          "hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
                          open === i && "bg-brand-soft hover:bg-brand-soft",
                        )}
                      >
                        <span className="flex items-baseline gap-2">
                          <span className="min-w-0 flex-1 overflow-x-clip text-ellipsis whitespace-nowrap text-sm font-medium [text-box:trim-start_cap_alphabetic]">
                            {m.from.name}
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums [text-box:trim-start_cap_alphabetic] @max-[200px]:hidden">
                            {m.time}
                          </span>
                        </span>
                        <span className="mt-1 block overflow-x-clip text-ellipsis whitespace-nowrap text-[13px] text-muted-foreground [text-box:trim-end_cap_alphabetic]">
                          {m.subject}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </ResizablePanel>
            <ResizableHandle withGrip />
            <ResizablePanel defaultSize={44} minSize={30} aria-label="Message">
              <ScrollArea aria-label={message.subject} className="h-full">
                <article className="@container p-6 [text-box:trim-both_cap_alphabetic]">
                  <h3 className="text-lg font-semibold tracking-tight text-balance">{message.subject}</h3>
                  <div className="mt-4 flex items-center gap-3">
                    <img
                      src={message.from.avatar}
                      alt=""
                      width={36}
                      height={36}
                      className="size-9 shrink-0 rounded-full @max-[220px]:hidden"
                    />
                    <div className="min-w-0">
                      <p className="overflow-x-clip text-ellipsis whitespace-nowrap text-sm font-medium">
                        {message.from.name}
                      </p>
                      <p className="overflow-x-clip text-ellipsis whitespace-nowrap text-[13px] text-muted-foreground">
                        {message.from.email}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 space-y-3 border-t border-border pt-5 text-sm leading-6 text-foreground/90 [text-box:trim-start_cap_alphabetic]">
                    {message.body.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                  </div>
                </article>
              </ScrollArea>
            </ResizablePanel>
          </ResizableGroup>
        </div>
      </div>
    </div>
  );
}

"use client";

import { TaskList, type TaskListTask } from "@/components/miyuki-ui/task-list";

const packing: TaskListTask[] = [
  {
    id: "transceiver",
    label: "Avalanche transceiver",
    note: "Fresh batteries, tested in search mode",
    done: false,
  },
  { id: "probe", label: "Probe and shovel", done: true },
  { id: "skins", label: "Climbing skins, dried overnight", done: false },
  { id: "crampons", label: "Ski crampons for the upper ridge", done: false },
  { id: "layers", label: "Down jacket and spare gloves", done: false },
  { id: "thermos", label: "Thermos of hot genmaicha", done: false },
  { id: "headlamp", label: "Headlamp", done: true },
];

export default function TaskListDemo() {
  return (
    <div className="w-full max-w-[400px] rounded-xl border border-border bg-card p-5 pt-7 shadow-sm">
      <div className="mb-3 flex flex-col gap-0.5 px-2">
        <h3 className="text-base font-semibold text-foreground [text-box:trim-start_cap_alphabetic]">
          Hakuba Norikura tour
        </h3>
        <p className="text-[13px] text-muted-foreground">Packing list, leaving Saturday at 05:30</p>
      </div>
      <TaskList aria-label="Packing list" defaultTasks={packing} />
    </div>
  );
}

"use client";

import { useState } from "react";
import { type AgentTask, AgentTasks } from "@/components/miyuki-ui/agent-tasks";

const first: AgentTask[] = [
  {
    id: "read",
    title: "Read the winter timetable data",
    status: "done",
    detail: "412 departures across 9 stations",
  },
  {
    id: "board",
    title: "Lay out the departures board",
    status: "running",
    detail: "Placing the Hakodate line",
  },
  {
    id: "preview",
    title: "Open a preview of the timetable page",
    status: "approval",
    detail: "This starts a local server on port 4173. Allow it?",
  },
  {
    id: "narrow",
    title: "Check the layout at 360 pixels",
    status: "failed",
    detail: "The platform column runs off the screen.",
  },
  { id: "staging", title: "Publish to the staging site", status: "skipped", detail: "Skipped at your request" },
  { id: "summary", title: "Write a summary of the changes", status: "pending" },
];

export default function AgentTasksStatesDemo() {
  const [tasks, setTasks] = useState(first);
  const set = (id: string, status: AgentTask["status"], detail?: string) =>
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, status, detail } : t)));

  return (
    <AgentTasks
      className="max-w-[440px]"
      tasks={tasks}
      onApprove={(id) => set(id, "running", "Starting the preview server")}
      onDeny={(id) => set(id, "skipped", "Not allowed")}
      onRetry={(id) => set(id, "running", "Stacking the platform column under the times")}
      onSkip={(id) => set(id, "skipped", "Skipped at your request")}
    />
  );
}
